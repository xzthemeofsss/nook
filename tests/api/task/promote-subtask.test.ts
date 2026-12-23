import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  delete: vi.fn(),
  createActivities: vi.fn(),
  publishEvent: vi.fn(),
}));

vi.mock("../../../apps/api/src/database", () => ({
  default: {
    transaction: (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        select: mocks.select,
        delete: mocks.delete,
      }),
  },
}));

vi.mock("../../../apps/api/src/activity/controllers/create-activities", () => ({
  default: mocks.createActivities,
}));

vi.mock("../../../apps/api/src/events", () => ({
  publishEvent: mocks.publishEvent,
}));

import promoteSubtask from "../../../apps/api/src/task/controllers/promote-subtask";

function mockLockedTaskQuery(rows: unknown[]) {
  mocks.select.mockReturnValueOnce({
    from: () => ({
      innerJoin: () => ({
        where: () => ({
          for: () => ({
            limit: async () => rows,
          }),
        }),
      }),
    }),
  });
}

function mockParentRelationsQuery(rows: unknown[]) {
  mocks.select.mockReturnValueOnce({
    from: () => ({
      innerJoin: () => ({
        innerJoin: () => ({
          where: async () => rows,
        }),
      }),
    }),
  });
}

describe("promoteSubtask controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.delete.mockReturnValue({ where: async () => undefined });
    mocks.createActivities.mockResolvedValue(undefined);
    mocks.publishEvent.mockResolvedValue(undefined);
  });

  it("detaches accessible parent relations, logs promoted activity, and publishes realtime events", async () => {
    const task = {
      id: "child-1",
      projectId: "proj-child",
      title: "Implement search",
      description: "Keep me",
      status: "in-progress",
      priority: "high",
    };
    const createdAt = new Date("2026-12-23T00:00:00.000Z");

    mockLockedTaskQuery([{ task, workspaceId: "ws-1" }]);
    mockParentRelationsQuery([
      {
        id: "rel-1",
        sourceTaskId: "parent-1",
        targetTaskId: "child-1",
        relationType: "subtask",
        createdAt,
        parentProjectId: "proj-parent",
        parentTitle: "Search Epic",
      },
    ]);

    const result = await promoteSubtask({
      taskId: "child-1",
      workspaceId: "ws-1",
      currentUserId: "user-1",
    });

    expect(result).toEqual({
      task,
      removedRelationIds: ["rel-1"],
      parentTaskIds: ["parent-1"],
    });
    expect(mocks.delete).toHaveBeenCalledOnce();
    expect(mocks.createActivities).toHaveBeenCalledWith(
      [
        {
          taskId: "child-1",
          type: "promoted",
          userId: "user-1",
          content: null,
          eventData: {
            parentTaskIds: ["parent-1"],
            parentTaskTitles: ["Search Epic"],
          },
        },
      ],
      expect.anything(),
    );
    expect(mocks.publishEvent).toHaveBeenCalledWith("task-relation.deleted", {
      id: "rel-1",
      sourceTaskId: "parent-1",
      targetTaskId: "child-1",
      relationType: "subtask",
      createdAt,
      taskId: "parent-1",
      projectId: "proj-parent",
      userId: "user-1",
    });
    expect(mocks.publishEvent).toHaveBeenCalledWith("task.updated", {
      taskId: "child-1",
      projectId: "proj-child",
      userId: "user-1",
    });
  });

  it("throws 404 when the task does not exist in the workspace", async () => {
    mockLockedTaskQuery([]);

    await expect(
      promoteSubtask({
        taskId: "missing",
        workspaceId: "ws-1",
        currentUserId: "user-1",
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(mocks.delete).not.toHaveBeenCalled();
    expect(mocks.publishEvent).not.toHaveBeenCalled();
  });

  it("throws 400 when the task has no accessible parent subtask relations", async () => {
    mockLockedTaskQuery([
      {
        task: { id: "standalone-1", projectId: "proj-1", title: "Solo" },
        workspaceId: "ws-1",
      },
    ]);
    mockParentRelationsQuery([]);

    await expect(
      promoteSubtask({
        taskId: "standalone-1",
        workspaceId: "ws-1",
        currentUserId: "user-1",
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(mocks.delete).not.toHaveBeenCalled();
    expect(mocks.publishEvent).not.toHaveBeenCalled();
  });
});

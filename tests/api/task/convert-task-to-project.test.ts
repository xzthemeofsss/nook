import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  insertProject: vi.fn(),
  prepareGithubMove: vi.fn(),
  claimTaskNumber: vi.fn(),
  nextTaskPosition: vi.fn(),
  filterUsersWithProjectAccess: vi.fn(),
  createActivities: vi.fn(),
  queueStorageCleanup: vi.fn(),
  publishEvent: vi.fn(),
  publishTaskMutation: vi.fn(),
}));

vi.mock("../../../apps/api/src/database", () => ({
  default: {
    transaction: (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        select: mocks.select,
        update: mocks.update,
        delete: mocks.delete,
      }),
  },
}));

vi.mock("../../../apps/api/src/project/controllers/insert-project", () => ({
  insertProject: mocks.insertProject,
}));
vi.mock("../../../apps/api/src/plugins/github/services/detached-issue", () => ({
  prepareGithubMove: mocks.prepareGithubMove,
}));
vi.mock("../../../apps/api/src/task/controllers/claim-task-numbers", () => ({
  claimTaskNumber: mocks.claimTaskNumber,
}));
vi.mock("../../../apps/api/src/task/controllers/next-task-position", () => ({
  nextTaskPosition: mocks.nextTaskPosition,
}));
vi.mock(
  "../../../apps/api/src/project-access/filter-users-with-project-access",
  () => ({
    filterUsersWithProjectAccess: mocks.filterUsersWithProjectAccess,
  }),
);
vi.mock("../../../apps/api/src/activity/controllers/create-activities", () => ({
  default: mocks.createActivities,
}));
vi.mock("../../../apps/api/src/storage/cleanup-queue", () => ({
  queueStorageCleanup: mocks.queueStorageCleanup,
}));
vi.mock("../../../apps/api/src/events", () => ({
  publishEvent: mocks.publishEvent,
}));
vi.mock("../../../apps/api/src/task/controllers/task-mutation-effects", () => ({
  publishTaskMutation: mocks.publishTaskMutation,
}));

import convertTaskToProject from "../../../apps/api/src/task/controllers/convert-task-to-project";

describe("convertTaskToProject controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prepareGithubMove.mockResolvedValue(undefined);
    mocks.claimTaskNumber.mockResolvedValue(1);
    mocks.nextTaskPosition.mockResolvedValue(1);
    mocks.filterUsersWithProjectAccess.mockResolvedValue(new Set(["user-1"]));
    mocks.createActivities.mockResolvedValue(undefined);
    mocks.queueStorageCleanup.mockResolvedValue(undefined);
    mocks.publishEvent.mockResolvedValue(undefined);
    mocks.publishTaskMutation.mockResolvedValue(undefined);
    mocks.delete.mockReturnValue({ where: async () => undefined });
  });

  it("creates the project, migrates subtasks, deletes direct parent links, and archives the source task", async () => {
    const sourceTask = {
      id: "task-epic",
      projectId: "proj-src",
      title: "Website Redesign",
      description: "Scope document",
      status: "in-progress",
      columnId: "src-col-progress",
      completedBeforeArchive: false,
      userId: "user-1",
    };
    const childTask = {
      id: "task-child",
      projectId: "proj-src",
      title: "Hero section",
      description: "Hero notes",
      status: "review",
      columnId: "src-col-review",
      completedBeforeArchive: false,
      userId: "user-1",
    };
    const createdProject = {
      id: "proj-new",
      workspaceId: "ws-1",
      name: "Website Redesign",
      slug: "WR",
      icon: "Rocket:blue",
      description: "Scope document",
      createdAt: new Date("2026-12-23T00:00:00.000Z"),
      isPublic: false,
      includeSubtasks: true,
      archivedAt: null,
      lastTaskNumber: 0,
      position: 1,
      backgroundObjectKey: null,
      backgroundMimeType: null,
      backgroundVersion: null,
    };

    mocks.insertProject.mockResolvedValue(createdProject);

    // 1. Lock source task
    mocks.select.mockReturnValueOnce({
      from: () => ({
        innerJoin: () => ({
          where: () => ({
            for: () => ({
              limit: async () => [
                {
                  task: sourceTask,
                  projectId: "proj-src",
                  projectName: "Main",
                  workspaceId: "ws-1",
                },
              ],
            }),
          }),
        }),
      }),
    });
    // 2. BFS round 1 (sourceTask -> childTask)
    mocks.select.mockReturnValueOnce({
      from: () => ({
        innerJoin: () => ({
          innerJoin: () => ({
            where: () => ({
              orderBy: async () => [
                {
                  relationId: "rel-epic-child",
                  sourceTaskId: sourceTask.id,
                  targetTaskId: childTask.id,
                  relationType: "subtask",
                  relationCreatedAt: new Date("2026-12-23T00:00:00.000Z"),
                  targetTask: childTask,
                  targetProjectName: "Main",
                },
              ],
            }),
          }),
        }),
      }),
    });
    // 3. BFS round 2 (no grandchildren)
    mocks.select.mockReturnValueOnce({
      from: () => ({
        innerJoin: () => ({
          innerJoin: () => ({
            where: () => ({
              orderBy: async () => [],
            }),
          }),
        }),
      }),
    });
    // 4. Lock source project key share
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          for: async () => [{ id: "proj-src" }],
        }),
      }),
    });
    // 5. Destination columns of new project
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          orderBy: async () => [
            { id: "new-backlog", slug: "backlog", isFinal: false, position: 0 },
            { id: "new-todo", slug: "to-do", isFinal: false, position: 1 },
            {
              id: "new-progress",
              slug: "in-progress",
              isFinal: false,
              position: 2,
            },
            { id: "new-done", slug: "done", isFinal: true, position: 3 },
          ],
        }),
      }),
    });
    // 6. Source project columns for completion detection
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: async () => [
          {
            id: "src-col-review",
            projectId: "proj-src",
            slug: "review",
            isFinal: false,
          },
        ],
      }),
    });
    // 7. Lock child task for update
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          for: () => ({
            limit: async () => [childTask],
          }),
        }),
      }),
    });
    // 8. Subquery inside externalLinkTable delete (tx.select({ id: integrationTable.id }))
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: () => [],
      }),
    });

    const updateSetCalls: unknown[] = [];
    mocks.update.mockImplementation(() => ({
      set: (values: unknown) => {
        updateSetCalls.push(values);
        return {
          where: () => ({
            returning: async () => [
              { ...sourceTask, status: "archived", columnId: null },
            ],
          }),
        };
      },
    }));

    const result = await convertTaskToProject({
      taskId: sourceTask.id,
      name: "Website Redesign",
      slug: "WR",
      icon: "Rocket:blue",
      sourceTaskAction: "archive",
      workspaceId: "ws-1",
      currentUserId: "user-1",
    });

    expect(result).toMatchObject({
      project: { id: "proj-new", name: "Website Redesign", slug: "WR" },
      sourceProjectId: "proj-src",
      sourceTaskId: "task-epic",
      sourceTaskAction: "archive",
      migratedTaskIds: ["task-child"],
      migratedCount: 1,
    });

    expect(mocks.insertProject).toHaveBeenCalledWith(expect.anything(), {
      workspaceId: "ws-1",
      name: "Website Redesign",
      icon: "Rocket:blue",
      slug: "WR",
      description: "Scope document",
      userId: "user-1",
    });

    // Subtask moved to new project and mapped from custom "review" -> "to-do".
    expect(updateSetCalls[0]).toEqual({
      projectId: "proj-new",
      status: "to-do",
      columnId: "new-todo",
      number: 1,
      position: 1,
    });
    // Assets updated to new project.
    expect(updateSetCalls[1]).toEqual({ projectId: "proj-new" });
    // Source task archived.
    expect(updateSetCalls[2]).toEqual({ status: "archived", columnId: null });

    expect(mocks.publishEvent).toHaveBeenCalledWith("project.updated", {
      projectId: "proj-new",
    });
    expect(mocks.publishEvent).toHaveBeenCalledWith(
      "task.moved",
      expect.objectContaining({
        taskId: "task-child",
        fromProjectId: "proj-src",
        toProjectId: "proj-new",
        oldStatus: "review",
        newStatus: "to-do",
      }),
    );
    expect(mocks.publishEvent).toHaveBeenCalledWith(
      "task-relation.deleted",
      expect.objectContaining({
        id: "rel-epic-child",
        sourceTaskId: "task-epic",
        targetTaskId: "task-child",
      }),
    );
    expect(mocks.publishTaskMutation).toHaveBeenCalledOnce();
  });

  it("queues asset cleanup and deletes the source task when sourceTaskAction is delete", async () => {
    const sourceTask = {
      id: "task-solo",
      projectId: "proj-src",
      title: "Solo Task",
      description: "Details",
      status: "to-do",
      columnId: "src-todo",
      completedBeforeArchive: false,
      userId: "user-1",
    };
    const createdProject = {
      id: "proj-new",
      workspaceId: "ws-1",
      name: "Solo Project",
      slug: "SOL",
      icon: "Layout",
      description: "Details",
      createdAt: new Date("2026-12-23T00:00:00.000Z"),
      isPublic: false,
      includeSubtasks: true,
      archivedAt: null,
      lastTaskNumber: 0,
      position: 0,
      backgroundObjectKey: null,
      backgroundMimeType: null,
      backgroundVersion: null,
    };
    mocks.insertProject.mockResolvedValue(createdProject);

    // 1. Lock source task
    mocks.select.mockReturnValueOnce({
      from: () => ({
        innerJoin: () => ({
          where: () => ({
            for: () => ({
              limit: async () => [
                {
                  task: sourceTask,
                  projectId: "proj-src",
                  projectName: "Main",
                  workspaceId: "ws-1",
                },
              ],
            }),
          }),
        }),
      }),
    });
    // 2. BFS round 1 (no subtasks)
    mocks.select.mockReturnValueOnce({
      from: () => ({
        innerJoin: () => ({
          innerJoin: () => ({
            where: () => ({
              orderBy: async () => [],
            }),
          }),
        }),
      }),
    });
    // 3. Lock source project key share
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          for: async () => [{ id: "proj-src" }],
        }),
      }),
    });
    // 4. Destination columns
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          orderBy: async () => [
            { id: "new-todo", slug: "to-do", isFinal: false, position: 0 },
          ],
        }),
      }),
    });
    // 5. Remaining relations on deleted task
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: async () => [],
      }),
    });
    // 6. Assets on deleted task
    mocks.select.mockReturnValueOnce({
      from: () => ({
        where: async () => [{ objectKey: "assets/old.png" }],
      }),
    });

    const result = await convertTaskToProject({
      taskId: sourceTask.id,
      name: "Solo Project",
      slug: "SOL",
      icon: "Layout",
      sourceTaskAction: "delete",
      workspaceId: "ws-1",
      currentUserId: "user-1",
    });

    expect(result.sourceTaskAction).toBe("delete");
    expect(result.migratedCount).toBe(0);
    expect(mocks.queueStorageCleanup).toHaveBeenCalledWith(expect.anything(), [
      "assets/old.png",
    ]);
    expect(mocks.publishEvent).toHaveBeenCalledWith(
      "task.deleted",
      expect.objectContaining({
        taskId: "task-solo",
        projectId: "proj-src",
      }),
    );
  });
});

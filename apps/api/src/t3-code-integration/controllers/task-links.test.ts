import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  activityTable,
  columnTable,
  t3CodeTaskLinkTable,
  taskTable,
  workspaceUserTable,
} from "../../database/schema";

const mocks = vi.hoisted(() => {
  type TaskRow = {
    id: string;
    projectId: string;
    title: string;
    status: string;
    priority: string;
    userId: string | null;
    executionMachine: string | null;
    dueDate: Date | null;
    columnId: string | null;
    description: string | null;
  };

  type LinkRow = {
    id: string;
    taskId: string;
    projectId: string;
    integrationId: string | null;
    t3ProjectId: string | null;
    environmentId: string | null;
    machineName: string | null;
    t3ThreadId: string;
    t3ThreadTitle: string | null;
    t3ThreadUrl: string;
    t3Status:
      | "idle"
      | "preparing"
      | "queued"
      | "starting"
      | "running"
      | "waiting"
      | "completed"
      | "settled"
      | "interrupted"
      | "failed"
      | "cancelled"
      | "rolled_back";
    statusSummary: string | null;
    latestRunId: string | null;
    nookAgentId: string | null;
    nookAgentName: string | null;
    providerInstanceId: string | null;
    model: string | null;
    runtimeMode:
      | "approval-required"
      | "auto-accept-edits"
      | "auto"
      | "full-access"
      | null;
    interactionMode: "default" | "plan" | null;
    lastSyncedAt: Date | null;
    lastMappedColumnSlug: string | null;
    createdAt: Date;
    updatedAt: Date;
  };

  const state = {
    workspaceId: "ws-1",
    task: null as unknown as TaskRow,
    columns: [] as Array<{ id: string; slug: string; isFinal: boolean }>,
    members: [] as Array<{ id: string; name: string; role: string }>,
    integration: null as {
      id: string;
      projectId: string;
      type: string;
      isActive: boolean;
      config: string;
    } | null,
    existingLink: null as LinkRow | null,
    activities: [] as Array<Record<string, unknown>>,
    taskUpdates: [] as Array<Record<string, unknown>>,
    savedLinkValues: null as Record<string, unknown> | null,
    updatedLinkSet: null as Record<string, unknown> | null,
  };

  const tx = {
    select: vi.fn(() => ({
      from: (table: unknown) => {
        if (table === workspaceUserTable) {
          return {
            innerJoin: () => ({
              where: async () => state.members,
            }),
          };
        }
        if (table === taskTable) {
          return {
            where: () => ({
              for: async () => [state.task],
            }),
          };
        }
        if (table === columnTable) {
          return {
            where: () => ({
              orderBy: async () => state.columns,
            }),
          };
        }
        throw new Error(`Unexpected tx.select table: ${String(table)}`);
      },
    })),
    update: vi.fn((table: unknown) => {
      if (table === taskTable) {
        return {
          set: (values: Record<string, unknown>) => {
            state.taskUpdates.push(values);
            return {
              where: () => ({
                returning: async () => {
                  state.task = { ...state.task, ...values };
                  return [state.task];
                },
              }),
            };
          },
        };
      }
      if (table === t3CodeTaskLinkTable) {
        return {
          set: (values: Record<string, unknown>) => {
            state.updatedLinkSet = values;
            return {
              where: () => ({
                returning: async () => {
                  const base = state.existingLink;
                  if (!base) return [];
                  state.existingLink = { ...base, ...values } as LinkRow;
                  return [state.existingLink];
                },
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected tx.update table: ${String(table)}`);
    }),
    insert: vi.fn((table: unknown) => {
      if (table === activityTable) {
        return {
          values: async (rows: Array<Record<string, unknown>>) => {
            state.activities.push(...rows);
          },
        };
      }
      if (table === t3CodeTaskLinkTable) {
        return {
          values: (values: Record<string, unknown>) => {
            state.savedLinkValues = values;
            return {
              onConflictDoUpdate: ({
                set,
              }: {
                set: Record<string, unknown>;
              }) => ({
                returning: async () => {
                  const now = new Date();
                  const next = state.existingLink
                    ? ({ ...state.existingLink, ...set } as LinkRow)
                    : ({
                        id: "link-1",
                        createdAt: now,
                        updatedAt: now,
                        ...values,
                      } as LinkRow);
                  state.existingLink = next;
                  return [next];
                },
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected tx.insert table: ${String(table)}`);
    }),
  };

  const db = {
    select: vi.fn(() => ({
      from: (table: unknown) => {
        if (table === taskTable) {
          return {
            innerJoin: () => ({
              where: () => ({
                limit: async () => [
                  {
                    taskId: state.task.id,
                    projectId: state.task.projectId,
                    workspaceId: state.workspaceId,
                  },
                ],
              }),
            }),
          };
        }
        if (table === t3CodeTaskLinkTable) {
          return {
            innerJoin: () => ({
              where: () => ({
                limit: async () =>
                  state.existingLink
                    ? [
                        {
                          link: state.existingLink,
                          workspaceId: state.workspaceId,
                        },
                      ]
                    : [],
              }),
            }),
            where: () => ({
              limit: async () =>
                state.existingLink
                  ? [
                      {
                        t3Status: state.existingLink.t3Status,
                        nookAgentId: state.existingLink.nookAgentId,
                        nookAgentName: state.existingLink.nookAgentName,
                      },
                    ]
                  : [],
            }),
          };
        }
        throw new Error(`Unexpected db.select table: ${String(table)}`);
      },
    })),
    query: {
      integrationTable: {
        findFirst: vi.fn(async () => state.integration),
      },
    },
    transaction: vi.fn(async (callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  return {
    state,
    tx,
    db,
    publishEvent: vi.fn(),
    findInaccessibleProjectIds: vi.fn(),
  };
});

vi.mock("../../database", () => ({
  default: mocks.db,
}));

vi.mock("../../events", () => ({
  publishEvent: mocks.publishEvent,
}));

vi.mock("../../project-access/find-inaccessible-project-ids", () => ({
  findInaccessibleProjectIds: mocks.findInaccessibleProjectIds,
}));

import {
  createOrUpdateTaskT3CodeLink,
  updateTaskT3CodeLink,
} from "./task-links";

function makeBaseLink(
  overrides: Partial<NonNullable<typeof mocks.state.existingLink>> = {},
) {
  const now = new Date("2026-12-25T10:00:00.000Z");
  return {
    id: "link-1",
    taskId: "task-1",
    projectId: "proj-1",
    integrationId: "int-1",
    t3ProjectId: "mcp:proj-nook",
    environmentId: "env-1",
    machineName: null,
    t3ThreadId: "thread-1",
    t3ThreadTitle: "NOK-13",
    t3ThreadUrl: "t3-thread://v2/env-1/thread-1",
    t3Status: "running" as const,
    statusSummary: null,
    latestRunId: null,
    nookAgentId: "agent-zepplin",
    nookAgentName: "zepplin",
    providerInstanceId: "antigravity",
    model: "gemini-4-neon",
    runtimeMode: "full-access" as const,
    interactionMode: "default" as const,
    lastSyncedAt: now,
    lastMappedColumnSlug: "in-progress",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.state.workspaceId = "ws-1";
  mocks.state.task = {
    id: "task-1",
    projectId: "proj-1",
    title: "Sync agent assignee",
    status: "to-do",
    priority: "medium",
    userId: "user-owner",
    executionMachine: null,
    dueDate: null,
    columnId: "col-todo",
    description: null,
  };
  mocks.state.columns = [
    { id: "col-todo", slug: "to-do", isFinal: false },
    { id: "col-in-progress", slug: "in-progress", isFinal: false },
    { id: "col-done", slug: "done", isFinal: true },
  ];
  mocks.state.members = [
    { id: "user-owner", name: "Owner", role: "owner" },
    { id: "agent-zepplin", name: "zepplin", role: "agent" },
    { id: "agent-odo", name: "odo", role: "agent" },
  ];
  mocks.state.integration = {
    id: "int-1",
    projectId: "proj-1",
    type: "t3-code",
    isActive: true,
    config: JSON.stringify({
      t3ProjectId: "mcp:proj-nook",
      environmentId: "env-1",
      autoSyncStatus: true,
    }),
  };
  mocks.state.existingLink = null;
  mocks.state.activities = [];
  mocks.state.taskUpdates = [];
  mocks.state.savedLinkValues = null;
  mocks.state.updatedLinkSet = null;
  mocks.publishEvent.mockResolvedValue(undefined);
  mocks.findInaccessibleProjectIds.mockResolvedValue([]);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("T3 Code task-links assignee synchronization", () => {
  it("assigns the task to the resolved workspace agent on a new link, backfills nookAgentId, and emits activity and realtime events", async () => {
    const result = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
        nookAgentName: "zepplin",
      },
    });

    expect(result.taskStatusSyncedTo).toBe("in-progress");
    expect(result.taskAssigneeSyncedTo).toBe("agent-zepplin");
    expect(result.link.nookAgentId).toBe("agent-zepplin");
    expect(result.link.nookAgentName).toBe("zepplin");
    expect(mocks.state.task.userId).toBe("agent-zepplin");
    expect(mocks.state.task.status).toBe("in-progress");
    expect(mocks.state.taskUpdates).toHaveLength(1);

    expect(mocks.state.activities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          taskId: "task-1",
          type: "status_changed",
          userId: null,
          externalUserName: "zepplin",
          externalSource: "t3-code",
        }),
        expect.objectContaining({
          taskId: "task-1",
          type: "assignee_changed",
          userId: null,
          externalUserName: "zepplin",
          externalSource: "t3-code",
          eventData: {
            newAssigneeId: "agent-zepplin",
            newAssignee: "zepplin",
            isSelfAssigned: false,
          },
        }),
      ]),
    );

    expect(mocks.publishEvent).toHaveBeenCalledWith(
      "task.assignee_changed",
      expect.objectContaining({
        taskId: "task-1",
        oldAssignee: "user-owner",
        newAssigneeId: "agent-zepplin",
        newAssignee: "zepplin",
        workspaceId: "ws-1",
      }),
    );
    expect(mocks.publishEvent).toHaveBeenCalledWith(
      "task.status_changed",
      expect.objectContaining({
        taskId: "task-1",
        oldStatus: "to-do",
        newStatus: "in-progress",
      }),
    );
  });

  it("does not overwrite a manually changed assignee on an idempotent repeat link", async () => {
    mocks.state.existingLink = makeBaseLink({
      t3Status: "running",
      nookAgentId: "agent-zepplin",
      nookAgentName: "zepplin",
    });
    mocks.state.task.status = "in-progress";
    mocks.state.task.columnId = "col-in-progress";
    mocks.state.task.userId = "user-owner";

    const result = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
        nookAgentName: "zepplin",
      },
    });

    expect(result.taskAssigneeSyncedTo).toBeNull();
    expect(mocks.state.task.userId).toBe("user-owner");
    expect(mocks.state.taskUpdates).toHaveLength(0);
    expect(mocks.publishEvent).not.toHaveBeenCalledWith(
      "task.assignee_changed",
      expect.anything(),
    );
  });

  it("does not overwrite a manually changed assignee when settling an existing link whose nookAgentId was null", async () => {
    mocks.state.existingLink = makeBaseLink({
      t3Status: "running",
      nookAgentId: null,
      nookAgentName: "zepplin",
    });
    mocks.state.task.status = "in-progress";
    mocks.state.task.columnId = "col-in-progress";
    mocks.state.task.userId = "user-owner";

    const result = await updateTaskT3CodeLink({
      taskId: "task-1",
      linkId: "link-1",
      body: {
        t3Status: "completed",
        settled: true,
      },
    });

    expect(result.taskStatusSyncedTo).toBe("done");
    expect(result.taskAssigneeSyncedTo).toBeNull();
    expect(result.link.nookAgentId).toBe("agent-zepplin");
    expect(mocks.state.task.userId).toBe("user-owner");
    expect(mocks.state.task.status).toBe("done");
    expect(mocks.publishEvent).not.toHaveBeenCalledWith(
      "task.assignee_changed",
      expect.anything(),
    );
  });

  it("re-syncs assignee when reopening from settled or switching to another agent", async () => {
    mocks.state.existingLink = makeBaseLink({
      t3Status: "settled",
      nookAgentId: "agent-zepplin",
      nookAgentName: "zepplin",
    });
    mocks.state.task.status = "done";
    mocks.state.task.columnId = "col-done";
    mocks.state.task.userId = "user-owner";

    const reopened = await updateTaskT3CodeLink({
      taskId: "task-1",
      linkId: "link-1",
      body: {
        settled: false,
      },
    });

    expect(reopened.taskAssigneeSyncedTo).toBe("agent-zepplin");
    expect(reopened.taskStatusSyncedTo).toBe("in-progress");
    expect(mocks.state.task.userId).toBe("agent-zepplin");

    const switched = await updateTaskT3CodeLink({
      taskId: "task-1",
      linkId: "link-1",
      body: {
        t3Status: "running",
        nookAgentName: "odo",
      },
    });

    expect(switched.taskAssigneeSyncedTo).toBe("agent-odo");
    expect(switched.link.nookAgentId).toBe("agent-odo");
    expect(switched.link.nookAgentName).toBe("odo");
    expect(mocks.state.task.userId).toBe("agent-odo");
  });

  it("respects explicit syncTaskAssignee false and true overrides", async () => {
    const skipped = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
        nookAgentName: "zepplin",
        syncTaskAssignee: false,
      },
    });

    expect(skipped.taskAssigneeSyncedTo).toBeNull();
    expect(mocks.state.task.userId).toBe("user-owner");

    const forced = await updateTaskT3CodeLink({
      taskId: "task-1",
      linkId: "link-1",
      body: {
        t3Status: "running",
        syncTaskAssignee: true,
      },
    });

    expect(forced.taskAssigneeSyncedTo).toBe("agent-zepplin");
    expect(mocks.state.task.userId).toBe("agent-zepplin");
  });

  it("skips assignee sync gracefully when the resolved agent lacks project access", async () => {
    mocks.findInaccessibleProjectIds.mockResolvedValue(["proj-1"]);

    const result = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
        nookAgentName: "zepplin",
      },
    });

    expect(result.taskStatusSyncedTo).toBe("in-progress");
    expect(result.taskAssigneeSyncedTo).toBeNull();
    expect(mocks.state.task.userId).toBe("user-owner");
    expect(mocks.state.task.status).toBe("in-progress");
  });

  it("resolves explicit nookAgentName over project defaultAgent and model mappings", async () => {
    mocks.state.integration = {
      id: "int-1",
      projectId: "proj-1",
      type: "t3-code",
      isActive: true,
      config: JSON.stringify({
        t3ProjectId: "mcp:proj-nook",
        environmentId: "env-1",
        autoSyncStatus: true,
        defaultAgent: {
          nookAgentId: "agent-odo",
          nookAgentName: "odo",
        },
        agentMappings: [
          {
            nookAgentId: "agent-odo",
            nookAgentName: "odo",
            providerInstanceId: "antigravity",
            model: "gemini-4-neon",
          },
        ],
      }),
    };

    const created = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
        nookAgentName: "zepplin",
        providerInstanceId: "antigravity",
        model: "gemini-4-neon",
      },
    });

    expect(created.taskAssigneeSyncedTo).toBe("agent-zepplin");
    expect(created.link.nookAgentId).toBe("agent-zepplin");
    expect(created.link.nookAgentName).toBe("zepplin");
    expect(mocks.state.task.userId).toBe("agent-zepplin");

    const updated = await updateTaskT3CodeLink({
      taskId: "task-1",
      linkId: "link-1",
      body: {
        t3Status: "running",
        nookAgentName: "odo",
      },
    });

    expect(updated.taskAssigneeSyncedTo).toBe("agent-odo");
    expect(updated.link.nookAgentId).toBe("agent-odo");
    expect(updated.link.nookAgentName).toBe("odo");
    expect(mocks.state.task.userId).toBe("agent-odo");
  });

  it("resolves and assigns an authenticated agent caller when nookAgentId and nookAgentName are omitted", async () => {
    const result = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      userId: "agent-zepplin",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
      },
    });

    expect(result.taskAssigneeSyncedTo).toBe("agent-zepplin");
    expect(result.link.nookAgentId).toBe("agent-zepplin");
    expect(result.link.nookAgentName).toBe("zepplin");
    expect(mocks.state.task.userId).toBe("agent-zepplin");
    expect(mocks.state.activities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "assignee_changed",
          userId: "agent-zepplin",
          eventData: {
            newAssigneeId: "agent-zepplin",
            newAssignee: "zepplin",
            isSelfAssigned: true,
          },
        }),
      ]),
    );
  });

  it("persists machineName from project environmentName, API key fallback, and explicit payload and syncs task.executionMachine", async () => {
    mocks.state.integration = {
      id: "int-1",
      projectId: "proj-1",
      type: "t3-code",
      isActive: true,
      config: JSON.stringify({
        t3ProjectId: "mcp:proj-nook",
        environmentId: "env-1",
        environmentName: "zepplin",
        autoSyncStatus: true,
      }),
    };

    const fromConfig = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      userId: "agent-zepplin",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
      },
    });

    expect(fromConfig.link.machineName).toBe("zepplin");
    expect(mocks.state.task.executionMachine).toBe("zepplin");

    mocks.state.existingLink = makeBaseLink({ machineName: "zepplin" });
    const fromApiKey = await createOrUpdateTaskT3CodeLink({
      taskId: "task-1",
      userId: "agent-odo",
      apiKeyMachineName: "odo",
      body: {
        t3ThreadId: "thread-1",
        t3Status: "running",
        nookAgentName: "odo",
      },
    });

    expect(fromApiKey.link.machineName).toBe("odo");
    expect(mocks.state.task.executionMachine).toBe("odo");

    mocks.state.existingLink = makeBaseLink({
      nookAgentId: "agent-odo",
      nookAgentName: "odo",
      machineName: "odo",
    });
    const fromExplicit = await updateTaskT3CodeLink({
      taskId: "task-1",
      linkId: "link-1",
      body: {
        machineName: "pve",
      },
    });

    expect(fromExplicit.link.machineName).toBe("pve");
    expect(mocks.state.task.executionMachine).toBe("pve");
  });
});

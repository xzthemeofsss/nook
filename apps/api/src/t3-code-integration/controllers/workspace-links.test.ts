import { describe, expect, it } from "vite-plus/test";
import {
  buildWorkspaceT3CodeRunsResponse,
  type WorkspaceT3CodeRunRow,
} from "./workspace-links";

function makeRow(
  overrides: Partial<WorkspaceT3CodeRunRow> & Pick<WorkspaceT3CodeRunRow, "id">,
): WorkspaceT3CodeRunRow {
  return {
    taskId: `task-${overrides.id}`,
    projectId: "proj-1",
    integrationId: null,
    t3ProjectId: "t3-proj-1",
    environmentId: "env-1",
    machineName: "zepplin",
    t3ThreadId: `th-${overrides.id}`,
    t3ThreadTitle: `Thread ${overrides.id}`,
    t3ThreadUrl: `t3-thread://v2/env-1/th-${overrides.id}`,
    t3Status: "running",
    statusSummary: null,
    latestRunId: null,
    nookAgentId: null,
    nookAgentName: "zepplin",
    providerInstanceId: "antigravity",
    model: "gemini-4-neon",
    runtimeMode: "full-access",
    interactionMode: "default",
    lastSyncedAt: new Date("2026-12-31T03:00:00Z"),
    lastMappedColumnSlug: "in-progress",
    createdAt: new Date("2026-12-31T01:00:00Z"),
    updatedAt: new Date("2026-12-31T03:00:00Z"),
    taskNumber: 1,
    taskTitle: `Task ${overrides.id}`,
    taskStatus: "in-progress",
    taskPriority: "medium",
    taskExecutionMachine: null,
    projectName: "Nook",
    projectSlug: "NOK",
    projectIcon: null,
    ...overrides,
  };
}

describe("buildWorkspaceT3CodeRunsResponse", () => {
  it("computes summary counts and sorts by urgency then updatedAt desc", () => {
    const rows = [
      makeRow({
        id: "settled-1",
        t3Status: "settled",
        machineName: "pve",
        updatedAt: new Date("2026-12-31T06:00:00Z"),
      }),
      makeRow({
        id: "completed-1",
        t3Status: "completed",
        machineName: "odo",
        updatedAt: new Date("2026-12-31T05:00:00Z"),
      }),
      makeRow({
        id: "running-1",
        t3Status: "running",
        machineName: "lucario",
        updatedAt: new Date("2026-12-31T04:00:00Z"),
      }),
      makeRow({
        id: "failed-1",
        t3Status: "failed",
        machineName: "zepplin",
        updatedAt: new Date("2026-12-31T02:00:00Z"),
      }),
      makeRow({
        id: "waiting-1",
        t3Status: "waiting",
        machineName: "zepplin",
        updatedAt: new Date("2026-12-31T01:00:00Z"),
      }),
    ];

    const result = buildWorkspaceT3CodeRunsResponse(rows);

    expect(result.items.map((item) => item.id)).toEqual([
      "waiting-1",
      "failed-1",
      "running-1",
      "completed-1",
      "settled-1",
    ]);
    expect(result.machines).toEqual(["lucario", "odo", "pve", "zepplin"]);
    expect(result.summary).toEqual({
      needsAttention: 3,
      waiting: 1,
      running: 1,
      completed: 1,
      failed: 1,
      settled: 1,
      total: 5,
    });
  });

  it("filters items by execution machine while preserving full machines list", () => {
    const rows = [
      makeRow({ id: "a", machineName: "zepplin", t3Status: "waiting" }),
      makeRow({
        id: "b",
        machineName: null,
        taskExecutionMachine: "odo",
        t3Status: "running",
      }),
    ];

    const result = buildWorkspaceT3CodeRunsResponse(rows, { machine: "odo" });
    expect(result.machines).toEqual(["odo", "zepplin"]);
    expect(result.items.map((item) => item.id)).toEqual(["b"]);
    expect(result.summary.running).toBe(1);
    expect(result.summary.waiting).toBe(0);
    expect(result.summary.total).toBe(1);
  });
});

import { describe, expect, it } from "vite-plus/test";
import type { WorkspaceT3CodeRunItem } from "@/fetchers/t3-code-integration/types";
import {
  classifyWorkspaceRunBucket,
  groupWorkspaceRuns,
  resolveWorkspaceRunDesktopUrl,
} from "./workspace-runs";

function makeRun(
  id: string,
  t3Status: WorkspaceT3CodeRunItem["t3Status"],
): WorkspaceT3CodeRunItem {
  return {
    id,
    taskId: `task-${id}`,
    projectId: "proj-1",
    integrationId: null,
    t3ProjectId: "t3-1",
    environmentId: "env-mac",
    machineName: "zepplin",
    t3ThreadId: `th-${id}`,
    t3ThreadTitle: `Thread ${id}`,
    t3ThreadUrl: `t3-thread://v2/env-mac/th-${id}`,
    t3Status,
    statusSummary: null,
    latestRunId: null,
    nookAgentId: null,
    nookAgentName: "zepplin",
    providerInstanceId: "antigravity",
    model: "gemini-4-neon",
    runtimeMode: "full-access",
    interactionMode: "default",
    lastSyncedAt: null,
    lastMappedColumnSlug: null,
    createdAt: "2026-12-31T01:00:00.000Z",
    updatedAt: "2026-12-31T02:00:00.000Z",
    taskNumber: 1,
    taskTitle: `Task ${id}`,
    taskStatus: "in-progress",
    taskPriority: "medium",
    taskExecutionMachine: "zepplin",
    projectName: "Nook",
    projectSlug: "NOK",
    projectIcon: null,
  };
}

describe("workspace-runs", () => {
  it("groups runs into needsYou, running, and recent buckets", () => {
    expect(classifyWorkspaceRunBucket("waiting")).toBe("needsYou");
    expect(classifyWorkspaceRunBucket("failed")).toBe("needsYou");
    expect(classifyWorkspaceRunBucket("completed")).toBe("needsYou");
    expect(classifyWorkspaceRunBucket("running")).toBe("running");
    expect(classifyWorkspaceRunBucket("queued")).toBe("running");
    expect(classifyWorkspaceRunBucket("settled")).toBe("recent");

    const grouped = groupWorkspaceRuns([
      makeRun("1", "waiting"),
      makeRun("2", "running"),
      makeRun("3", "settled"),
      makeRun("4", "completed"),
    ]);

    expect(grouped.needsYou.map((item) => item.id)).toEqual(["1", "4"]);
    expect(grouped.running.map((item) => item.id)).toEqual(["2"]);
    expect(grouped.recent.map((item) => item.id)).toEqual(["3"]);
  });

  it("builds a t3code desktop thread URL when environment and thread IDs are known", () => {
    expect(
      resolveWorkspaceRunDesktopUrl({
        t3ThreadId: "mcp:launch:abc",
        environmentId: "env-8f99",
        t3ThreadUrl: "t3-thread://v2/env-8f99/mcp:launch:abc",
      }),
    ).toBe("t3code://threads/env-8f99/mcp%3Alaunch%3Aabc");
  });
});

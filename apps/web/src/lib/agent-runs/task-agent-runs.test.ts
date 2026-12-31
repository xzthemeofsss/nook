import { describe, expect, it } from "vite-plus/test";
import type { T3CodeTaskLink } from "@/fetchers/t3-code-integration/types";
import type { ExternalLink } from "@/types/external-link";
import { collectTaskAgentRuns } from "./task-agent-runs";

describe("collectTaskAgentRuns", () => {
  it("merges T3 Code runs and non-T3 external agent sessions into one provider-agnostic list", () => {
    const t3Links: T3CodeTaskLink[] = [
      {
        id: "t3-1",
        taskId: "task-1",
        projectId: "proj-1",
        integrationId: "int-1",
        t3ProjectId: "mcp:nook",
        environmentId: "env-1",
        machineName: "zepplin",
        t3ThreadId: "th-1",
        t3ThreadTitle: "NOK-23 T3 run",
        t3ThreadUrl: "t3-thread://v2/env-1/th-1",
        t3Status: "waiting",
        statusSummary: "Waiting for review",
        latestRunId: null,
        nookAgentId: "agt-t3",
        nookAgentName: "T3 Code",
        providerInstanceId: "antigravity",
        model: "gemini-4-neon",
        runtimeMode: "full-access",
        interactionMode: "default",
        lastSyncedAt: "2026-12-31T03:00:00.000Z",
        lastMappedColumnSlug: "in-progress",
        createdAt: "2026-12-31T02:00:00.000Z",
        updatedAt: "2026-12-31T03:00:00.000Z",
      },
    ];

    const externalLinks = [
      {
        id: "ext-codex",
        taskId: "task-1",
        integrationId: null,
        resourceType: "codex_session",
        externalId: "codex-1",
        url: "codex://sessions/abc",
        title: "Codex refactor attempt",
        metadata: { machineName: "odo", model: "gpt-5.4" },
      },
      {
        id: "ext-alma",
        taskId: "task-1",
        integrationId: null,
        resourceType: "alma_session",
        externalId: "alma-1",
        url: "alma://threads/xyz",
        title: "Alma search branch",
        metadata: { statusSummary: "Evaluating candidate #2" },
      },
      {
        id: "ext-doc",
        taskId: "task-1",
        integrationId: null,
        resourceType: "url",
        externalId: "doc-1",
        url: "https://example.com/spec",
        title: "Regular spec link",
        metadata: null,
      },
    ] as unknown as ExternalLink[];

    const runs = collectTaskAgentRuns({ t3Links, externalLinks });

    expect(runs).toHaveLength(3);
    expect(runs.map((r) => [r.agentKind, r.source, r.title])).toEqual([
      ["t3", "t3-code", "NOK-23 T3 run"],
      ["codex", "external-link", "Codex refactor attempt"],
      ["alma", "external-link", "Alma search branch"],
    ]);
    expect(runs[1]?.machineName).toBe("odo");
    expect(runs[1]?.model).toBe("gpt-5.4");
    expect(runs[2]?.statusSummary).toBe("Evaluating candidate #2");
  });
});

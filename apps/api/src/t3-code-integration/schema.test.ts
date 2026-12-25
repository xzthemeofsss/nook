import { describe, expect, it } from "vite-plus/test";
import {
  createT3CodeIntegrationBody,
  createT3CodeTaskLinkBody,
  t3CodeWebhookPayloadSchema,
  updateT3CodeTaskLinkBody,
} from "./schema";

describe("t3-code-integration schemas", () => {
  it("validates project integration payloads", () => {
    const parsed = createT3CodeIntegrationBody.parse({
      t3ProjectId: "mcp:4e572a6f-3254-4149-8a63-6e486af3c066",
      t3ProjectTitle: "Nook",
      workspaceRoot: "/Users/dev/nook",
      environmentId: "env-1",
      agentMappings: [
        {
          nookAgentId: "coder",
          nookAgentName: "Coder Agent",
          providerInstanceId: "antigravity",
          model: "gemini-4-neon",
          runtimeMode: "full-access",
          interactionMode: "default",
        },
      ],
      statusMappings: {
        running: "in-progress",
        completed: "in-review",
      },
      autoSyncStatus: true,
    });

    expect(parsed.t3ProjectId).toBe("mcp:4e572a6f-3254-4149-8a63-6e486af3c066");
    expect(parsed.agentMappings).toHaveLength(1);
  });

  it("accepts t3-thread:// URLs and rejects unsafe schemes on task links", () => {
    expect(
      createT3CodeTaskLinkBody.safeParse({
        t3ThreadId: "mcp:launch:abc",
        t3ThreadUrl: "t3-thread://v2/env-1/mcp:launch:abc",
        t3Status: "running",
      }).success,
    ).toBe(true);

    expect(
      createT3CodeTaskLinkBody.safeParse({
        t3ThreadId: "mcp:launch:abc",
        t3ThreadUrl: "javascript:alert(1)",
        t3Status: "running",
      }).success,
    ).toBe(false);
  });

  it("rejects empty task link update payloads", () => {
    expect(updateT3CodeTaskLinkBody.safeParse({}).success).toBe(false);
    expect(
      updateT3CodeTaskLinkBody.safeParse({
        t3Status: "completed",
        statusSummary: "All checks green",
      }).success,
    ).toBe(true);
  });

  it("validates inbound webhook payloads", () => {
    const parsed = t3CodeWebhookPayloadSchema.parse({
      t3ThreadId: "mcp:launch:xyz",
      t3Status: "waiting",
      statusSummary: "Needs user review",
      providerInstanceId: "antigravity",
      model: "gemini-4-neon",
      syncTaskAssignee: false,
    });

    expect(parsed.t3Status).toBe("waiting");
    expect(parsed.model).toBe("gemini-4-neon");
    expect(parsed.syncTaskAssignee).toBe(false);
  });

  it("accepts syncTaskAssignee on link create and update payloads", () => {
    expect(
      createT3CodeTaskLinkBody.parse({
        t3ThreadId: "mcp:launch:abc",
        t3Status: "running",
        syncTaskAssignee: true,
      }).syncTaskAssignee,
    ).toBe(true);

    expect(
      updateT3CodeTaskLinkBody.parse({
        syncTaskAssignee: false,
      }).syncTaskAssignee,
    ).toBe(false);
  });
});

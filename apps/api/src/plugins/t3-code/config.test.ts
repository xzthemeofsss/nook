import { describe, expect, it } from "vite-plus/test";
import {
  buildT3ThreadUrl,
  isAllowedT3ThreadUrl,
  maskSyncSecret,
  normalizeT3CodeConfig,
  parseStoredT3CodeConfig,
  resolveAgentMapping,
  validateT3CodeConfig,
} from "./config";

describe("t3-code config", () => {
  it("normalizes project binding, agent mappings, and status mappings", () => {
    const config = normalizeT3CodeConfig({
      t3ProjectId: "  mcp:4e572a6f-3254-4149-8a63-6e486af3c066  ",
      t3ProjectTitle: "  Nook  ",
      workspaceRoot: "  /Users/dev/nook  ",
      environmentId: "  env-1  ",
      agentMappings: [
        {
          nookAgentId: "  coder  ",
          nookAgentName: "  Coder Agent  ",
          providerInstanceId: " antigravity ",
          model: " gemini-4-neon ",
          runtimeMode: "full-access",
        },
        {
          nookAgentId: "coder",
          nookAgentName: "Duplicate should be dropped",
        },
      ],
      statusMappings: {
        running: "  in-progress  ",
        completed: "in-review",
      },
      autoSyncStatus: true,
      syncSecret: "  super-secret-value-123  ",
    });

    expect(config).toEqual({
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
        },
      ],
      statusMappings: {
        running: "in-progress",
        completed: "in-review",
      },
      autoSyncStatus: true,
      syncSecret: "super-secret-value-123",
    });
  });

  it("builds canonical t3-thread URLs with or without environmentId", () => {
    expect(
      buildT3ThreadUrl({
        threadId: "mcp:launch:abc123",
        environmentId: "env-8f99",
      }),
    ).toBe("t3-thread://v2/env-8f99/mcp:launch:abc123");

    expect(buildT3ThreadUrl({ threadId: "thread-1" })).toBe(
      "t3-thread://thread-1",
    );
  });

  it("allows only safe T3 Code URL schemes", () => {
    expect(isAllowedT3ThreadUrl("t3-thread://v2/env/thread-1")).toBe(true);
    expect(isAllowedT3ThreadUrl("t3://open?thread=1")).toBe(true);
    expect(isAllowedT3ThreadUrl("https://t3.example.com/threads/1")).toBe(true);
    expect(isAllowedT3ThreadUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedT3ThreadUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedT3ThreadUrl("not-a-url")).toBe(false);
  });

  it("masks secrets without leaking full values", () => {
    expect(maskSyncSecret(undefined)).toBeNull();
    expect(maskSyncSecret("short")).toBe("••••");
    expect(maskSyncSecret("abcdefghijklmnop")).toBe("abcd…mnop");
  });

  it("validates and parses stored JSON config", async () => {
    expect(await validateT3CodeConfig({ t3ProjectId: "" })).toMatchObject({
      valid: false,
    });
    expect(await validateT3CodeConfig({ t3ProjectId: "proj-1" })).toEqual({
      valid: true,
    });

    const parsed = parseStoredT3CodeConfig(
      JSON.stringify({ t3ProjectId: "proj-1", autoSyncStatus: false }),
    );
    expect(parsed.t3ProjectId).toBe("proj-1");
    expect(parsed.autoSyncStatus).toBe(false);
    expect(parsed.agentMappings).toEqual([]);
  });

  it("resolves agent mappings by nookAgentId or provider+model", () => {
    const config = normalizeT3CodeConfig({
      t3ProjectId: "proj-1",
      agentMappings: [
        {
          nookAgentId: "agent-coder",
          nookAgentName: "Coder",
          providerInstanceId: "antigravity",
          model: "gemini-4-neon",
          runtimeMode: "full-access",
        },
        {
          nookAgentId: "agent-reviewer",
          nookAgentName: "Reviewer",
          providerInstanceId: "claude",
          model: "claude-opus-4",
          interactionMode: "plan",
        },
      ],
    });

    expect(
      resolveAgentMapping(config, { nookAgentId: "agent-reviewer" }),
    ).toMatchObject({ nookAgentName: "Reviewer" });

    expect(
      resolveAgentMapping(config, {
        providerInstanceId: "antigravity",
        model: "gemini-4-neon",
      }),
    ).toMatchObject({ nookAgentId: "agent-coder" });

    expect(
      resolveAgentMapping(config, {
        providerInstanceId: "codex",
        model: "gpt-5",
      }),
    ).toBeUndefined();
  });
});

import { describe, expect, it } from "vite-plus/test";
import {
  agentKindLabel,
  isAgentMember,
  isAgentRole,
  memberPickerHint,
  normalizeAgentKind,
  normalizeExecutionMachine,
} from "./agent";

describe("agent helpers", () => {
  it("normalizes supported agent kinds", () => {
    expect(normalizeAgentKind("T3")).toBe("t3");
    expect(normalizeAgentKind(" codex ")).toBe("codex");
    expect(normalizeAgentKind("alma")).toBe("alma");
    expect(normalizeAgentKind("pi")).toBe("pi");
    expect(normalizeAgentKind("unknown")).toBeNull();
    expect(normalizeAgentKind(null)).toBeNull();
  });

  it("detects agent role across comma-separated role strings", () => {
    expect(isAgentRole("agent")).toBe(true);
    expect(isAgentRole("member, agent")).toBe(true);
    expect(isAgentRole("admin")).toBe(false);
    expect(isAgentRole(null)).toBe(false);
  });

  it("detects agent members by role or agentKind", () => {
    expect(isAgentMember({ role: "agent", agentKind: null })).toBe(true);
    expect(isAgentMember({ role: "member", agentKind: "t3" })).toBe(true);
    expect(isAgentMember({ role: "member", agentKind: null })).toBe(false);
  });

  it("formats picker hints cleanly for agents and humans", () => {
    expect(
      memberPickerHint(
        {
          role: "agent",
          agentKind: "t3",
          email: "agent-123@agents.local",
        },
        "Agent",
      ),
    ).toBe("Agent · T3 Code");
    expect(
      memberPickerHint(
        {
          role: "agent",
          agentKind: null,
          email: "agent-123@agents.local",
        },
        "Agent",
      ),
    ).toBe("Agent");
    expect(
      memberPickerHint(
        {
          role: "member",
          agentKind: null,
          email: "alice@example.com",
        },
        "Agent",
      ),
    ).toBe("alice@example.com");
  });

  it("normalizes execution machine names", () => {
    expect(normalizeExecutionMachine("  zepplin  ")).toBe("zepplin");
    expect(normalizeExecutionMachine("   ")).toBeNull();
    expect(agentKindLabel("codex")).toBe("Codex");
  });
});

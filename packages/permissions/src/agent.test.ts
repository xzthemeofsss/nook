import { describe, expect, it } from "vite-plus/test";
import {
  AGENT_KINDS,
  getMachineBadgeText,
  isAgentKind,
  MAX_EXECUTION_MACHINE_LENGTH,
  normalizeAgentKind,
  normalizeExecutionMachine,
} from "./agent";

describe("agent kind & execution machine helpers", () => {
  it("recognizes the four built-in agent kinds", () => {
    expect(AGENT_KINDS).toEqual(["t3", "alma", "codex", "pi"]);
    for (const kind of AGENT_KINDS) {
      expect(isAgentKind(kind)).toBe(true);
      expect(normalizeAgentKind(` ${kind.toUpperCase()} `)).toBe(kind);
    }
    expect(isAgentKind("cursor")).toBe(false);
    expect(isAgentKind(null)).toBe(false);
    expect(normalizeAgentKind("unknown")).toBeNull();
    expect(normalizeAgentKind("")).toBeNull();
  });

  it("normalizes execution machine names and clamps length", () => {
    expect(normalizeExecutionMachine("  zepplin  ")).toBe("zepplin");
    expect(normalizeExecutionMachine("   ")).toBeNull();
    expect(normalizeExecutionMachine(null)).toBeNull();
    expect(
      normalizeExecutionMachine("a".repeat(MAX_EXECUTION_MACHINE_LENGTH + 10)),
    ).toHaveLength(MAX_EXECUTION_MACHINE_LENGTH);
  });

  it("extracts a single uppercase corner badge character for machine names", () => {
    expect(getMachineBadgeText("zepplin")).toBe("Z");
    expect(getMachineBadgeText("odo")).toBe("O");
    expect(getMachineBadgeText("pve")).toBe("P");
    expect(getMachineBadgeText("lucario")).toBe("L");
    expect(getMachineBadgeText("-mac-studio")).toBe("M");
    expect(getMachineBadgeText("主机1")).toBe("1");
    expect(getMachineBadgeText("家")).toBe("家");
    expect(getMachineBadgeText("   ")).toBeNull();
  });
});

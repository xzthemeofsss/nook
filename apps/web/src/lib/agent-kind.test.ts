import { describe, expect, it } from "vite-plus/test";
import {
  AGENT_KIND_META,
  getMachineBadgeDisplay,
  getMachineBadgeTone,
  resolveTaskExecutionMachine,
} from "./agent-kind";

describe("agent-kind helpers", () => {
  it("exposes metadata for all four built-in agent kinds", () => {
    expect(Object.keys(AGENT_KIND_META).sort()).toEqual([
      "alma",
      "codex",
      "pi",
      "t3",
    ]);
    expect(AGENT_KIND_META.t3.label).toBe("T3");
    expect(AGENT_KIND_META.alma.label).toBe("Alma");
    expect(AGENT_KIND_META.codex.label).toBe("Codex");
    expect(AGENT_KIND_META.pi.label).toBe("Pi");
  });

  it("derives stable badge text and color tone for machine names", () => {
    const badge = getMachineBadgeDisplay("  zepplin  ");
    expect(badge).toEqual({
      name: "zepplin",
      text: "Z",
      toneClassName: getMachineBadgeTone("ZEPPLIN"),
    });
    expect(getMachineBadgeDisplay("   ")).toBeNull();
    expect(getMachineBadgeDisplay(null)).toBeNull();
  });

  it("resolves execution machine from task field before falling back to T3 links", () => {
    expect(
      resolveTaskExecutionMachine({
        executionMachine: "pve",
        t3CodeLinks: [{ machineName: "zepplin" }],
      }),
    ).toBe("pve");
    expect(
      resolveTaskExecutionMachine({
        executionMachine: null,
        t3CodeLinks: [{ machineName: null }, { machineName: "lucario" }],
      }),
    ).toBe("lucario");
    expect(resolveTaskExecutionMachine({ executionMachine: null })).toBeNull();
  });
});

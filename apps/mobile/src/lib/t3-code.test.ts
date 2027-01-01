import { describe, expect, it } from "vite-plus/test";
import {
  classifyT3ThreadUrl,
  formatT3LinkMeta,
  normalizeT3Status,
  primaryT3Link,
  t3StatusMeta,
} from "./t3-code";

describe("t3-code helpers", () => {
  it("normalizes known and unknown statuses", () => {
    expect(normalizeT3Status("running")).toBe("running");
    expect(normalizeT3Status("settled")).toBe("settled");
    expect(normalizeT3Status("mystery")).toBe("idle");
    expect(normalizeT3Status(null)).toBe("idle");
  });

  it("picks active threads over newer terminal ones", () => {
    const links = [
      {
        id: "done",
        t3Status: "settled",
        updatedAt: "2026-12-31T05:00:00.000Z",
      },
      {
        id: "wait",
        t3Status: "waiting",
        updatedAt: "2026-12-31T04:00:00.000Z",
      },
      {
        id: "run",
        t3Status: "running",
        updatedAt: "2026-12-31T03:00:00.000Z",
      },
    ];
    expect(primaryT3Link(links)?.id).toBe("run");
  });

  it("breaks equal-priority ties by latest updatedAt", () => {
    const links = [
      {
        id: "older",
        t3Status: "waiting",
        updatedAt: "2026-12-31T03:00:00.000Z",
      },
      {
        id: "newer",
        t3Status: "waiting",
        updatedAt: "2026-12-31T04:00:00.000Z",
      },
    ];
    expect(primaryT3Link(links)?.id).toBe("newer");
    expect(primaryT3Link([])).toBeNull();
  });

  it("formats agent, machine, and model metadata", () => {
    expect(
      formatT3LinkMeta({
        nookAgentName: "zepplin",
        machineName: "zepplin",
        model: "gemini-4-neon",
        providerInstanceId: "antigravity",
      }),
    ).toBe("zepplin · gemini-4-neon");
    expect(
      formatT3LinkMeta({
        nookAgentName: "worker",
        machineName: "zepplin",
        model: "gemini-4-neon",
        providerInstanceId: "antigravity",
      }),
    ).toBe("worker · zepplin · gemini-4-neon");
    expect(
      formatT3LinkMeta({
        nookAgentName: null,
        machineName: "odo",
        model: null,
        providerInstanceId: "codex",
      }),
    ).toBe("odo · codex");
    expect(
      formatT3LinkMeta({
        nookAgentName: null,
        machineName: null,
        model: null,
        providerInstanceId: null,
      }),
    ).toBeNull();
  });

  it("classifies thread URLs and maps tones", () => {
    expect(classifyT3ThreadUrl("https://t3.example/thread/1")).toBe("web");
    expect(classifyT3ThreadUrl("t3-thread://v2/env/id")).toBe("native");
    expect(classifyT3ThreadUrl("t3://open")).toBe("native");
    expect(classifyT3ThreadUrl("javascript:alert(1)")).toBe("unsupported");
    expect(t3StatusMeta("settled").tone).toBe("success");
    expect(t3StatusMeta("failed").tone).toBe("danger");
    expect(t3StatusMeta("waiting").tone).toBe("warning");
  });
});

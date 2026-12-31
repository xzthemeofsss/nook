import { describe, expect, it } from "vite-plus/test";
import {
  formatT3SessionTooltip,
  getT3SessionVisualState,
  isKnownT3ThreadStatus,
  normalizeT3StatusSummary,
  selectPrimaryT3CodeSession,
} from "./session-status";

describe("session-status", () => {
  it("recognizes valid T3 thread statuses", () => {
    expect(isKnownT3ThreadStatus("waiting")).toBe(true);
    expect(isKnownT3ThreadStatus("running")).toBe(true);
    expect(isKnownT3ThreadStatus("settled")).toBe(true);
    expect(isKnownT3ThreadStatus("unknown")).toBe(false);
    expect(isKnownT3ThreadStatus(null)).toBe(false);
  });

  it("prioritizes waiting over running, failed, completed, and settled", () => {
    const selected = selectPrimaryT3CodeSession([
      {
        t3ThreadId: "th-settled",
        t3Status: "settled",
        updatedAt: "2026-12-31T05:00:00.000Z",
      },
      {
        t3ThreadId: "th-running",
        t3Status: "running",
        updatedAt: "2026-12-31T04:00:00.000Z",
      },
      {
        t3ThreadId: "th-waiting",
        t3Status: "waiting",
        updatedAt: "2026-12-31T03:00:00.000Z",
      },
      {
        t3ThreadId: "th-failed",
        t3Status: "failed",
        updatedAt: "2026-12-31T06:00:00.000Z",
      },
    ]);

    expect(selected?.t3ThreadId).toBe("th-waiting");
  });

  it("breaks equal-priority ties by most recent updatedAt", () => {
    const selected = selectPrimaryT3CodeSession([
      {
        t3ThreadId: "th-older",
        t3Status: "running",
        updatedAt: "2026-12-31T01:00:00.000Z",
      },
      {
        t3ThreadId: "th-newer",
        t3Status: "running",
        updatedAt: "2026-12-31T02:00:00.000Z",
      },
    ]);

    expect(selected?.t3ThreadId).toBe("th-newer");
  });

  it("maps statuses to expected visual tones", () => {
    expect(getT3SessionVisualState("waiting").tone).toBe("attention");
    expect(getT3SessionVisualState("running").tone).toBe("active");
    expect(getT3SessionVisualState("failed").tone).toBe("error");
    expect(getT3SessionVisualState("completed").tone).toBe("review");
    expect(getT3SessionVisualState("settled").tone).toBe("done");
    expect(getT3SessionVisualState("cancelled").tone).toBe("muted");
  });

  it("normalizes multiline whitespace in statusSummary", () => {
    expect(normalizeT3StatusSummary("  line 1\n  line 2  ")).toBe(
      "line 1 line 2",
    );
    expect(normalizeT3StatusSummary("   ")).toBeNull();
    expect(normalizeT3StatusSummary(null)).toBeNull();
  });

  it("formats tooltip with metadata and optional summary", () => {
    expect(
      formatT3SessionTooltip({
        baseLabel: "Open in T3 Code",
        statusLabel: "Waiting",
        machineName: "zepplin",
        statusSummary: "Needs decision on Phase 2",
        sessionCount: 2,
      }),
    ).toBe(
      "Open in T3 Code · Waiting · zepplin · ×2\nNeeds decision on Phase 2",
    );

    expect(
      formatT3SessionTooltip({
        baseLabel: "Open in T3 Code",
        statusLabel: "Running",
        sessionCount: 1,
      }),
    ).toBe("Open in T3 Code · Running");
  });
});

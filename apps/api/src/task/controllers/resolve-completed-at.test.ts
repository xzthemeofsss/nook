import { describe, expect, it } from "vite-plus/test";
import {
  isFinalFromColumns,
  resolveCompletedAt,
  resolveTaskTransitionCompletedAt,
  type WorkflowColumnState,
} from "./resolve-completed-at";

const NOW = new Date("2026-04-17T10:00:00.000Z");
const EARLIER = new Date("2026-04-10T08:30:00.000Z");

const COLUMNS: WorkflowColumnState[] = [
  { id: "col-todo", slug: "to-do", isFinal: false },
  { id: "col-progress", slug: "in-progress", isFinal: false },
  { id: "col-done", slug: "done", isFinal: true },
  { id: "col-canceled", slug: "canceled", isFinal: true },
];

describe("resolveCompletedAt", () => {
  it("stamps now when entering a final state", () => {
    expect(
      resolveCompletedAt({
        wasFinal: false,
        isFinal: true,
        existingCompletedAt: null,
        now: NOW,
      }),
    ).toBe(NOW);
  });

  it("preserves existing timestamp when staying in a final state", () => {
    expect(
      resolveCompletedAt({
        wasFinal: true,
        isFinal: true,
        existingCompletedAt: EARLIER,
        now: NOW,
      }),
    ).toBe(EARLIER);
  });

  it("backfills now when staying in a final state with a missing timestamp", () => {
    expect(
      resolveCompletedAt({
        wasFinal: true,
        isFinal: true,
        existingCompletedAt: null,
        now: NOW,
      }),
    ).toBe(NOW);
  });

  it("clears completedAt when leaving a final state", () => {
    expect(
      resolveCompletedAt({
        wasFinal: true,
        isFinal: false,
        existingCompletedAt: EARLIER,
        now: NOW,
      }),
    ).toBeNull();
  });

  it("keeps completedAt null when staying in a non-final state", () => {
    expect(
      resolveCompletedAt({
        wasFinal: false,
        isFinal: false,
        existingCompletedAt: EARLIER,
        now: NOW,
      }),
    ).toBeNull();
  });
});

describe("isFinalFromColumns", () => {
  it("uses explicit columnId when available", () => {
    expect(isFinalFromColumns(COLUMNS, "done", "col-done")).toBe(true);
    expect(isFinalFromColumns(COLUMNS, "to-do", "col-todo")).toBe(false);
  });

  it("falls back to slug matching when columnId is null", () => {
    expect(isFinalFromColumns(COLUMNS, "done", null)).toBe(true);
    expect(isFinalFromColumns(COLUMNS, "in-progress", null)).toBe(false);
    expect(isFinalFromColumns(COLUMNS, "unknown", null)).toBe(false);
  });

  it("requires all matching columns to be final on ambiguous legacy slugs", () => {
    const ambiguous: WorkflowColumnState[] = [
      { id: "col-1", slug: "done", isFinal: false },
      { id: "col-2", slug: "done", isFinal: true },
    ];
    expect(isFinalFromColumns(ambiguous, "done", null)).toBe(false);
    expect(isFinalFromColumns(ambiguous, "done", "col-2")).toBe(true);
  });

  it("preserves completedBeforeArchive for archived tasks and returns false for planned", () => {
    expect(isFinalFromColumns(COLUMNS, "archived", null, true)).toBe(true);
    expect(isFinalFromColumns(COLUMNS, "archived", null, false)).toBe(false);
    expect(isFinalFromColumns(COLUMNS, "planned", null, true)).toBe(false);
  });
});

describe("resolveTaskTransitionCompletedAt", () => {
  it("preserves completedAt when archiving a completed task", () => {
    expect(
      resolveTaskTransitionCompletedAt({
        columns: COLUMNS,
        before: {
          status: "done",
          columnId: "col-done",
          completedBeforeArchive: false,
          completedAt: EARLIER,
        },
        next: { status: "archived", columnId: null },
        now: NOW,
      }),
    ).toBe(EARLIER);
  });

  it("keeps completedAt null when archiving an open task", () => {
    expect(
      resolveTaskTransitionCompletedAt({
        columns: COLUMNS,
        before: {
          status: "to-do",
          columnId: "col-todo",
          completedBeforeArchive: false,
          completedAt: null,
        },
        next: { status: "archived", columnId: null },
        now: NOW,
      }),
    ).toBeNull();
  });

  it("clears completedAt when unarchiving a completed task to an open column", () => {
    expect(
      resolveTaskTransitionCompletedAt({
        columns: COLUMNS,
        before: {
          status: "archived",
          columnId: null,
          completedBeforeArchive: true,
          completedAt: EARLIER,
        },
        next: { status: "to-do", columnId: "col-todo" },
        now: NOW,
      }),
    ).toBeNull();
  });

  it("preserves completedAt when moving between two final columns", () => {
    expect(
      resolveTaskTransitionCompletedAt({
        columns: COLUMNS,
        before: {
          status: "done",
          columnId: "col-done",
          completedBeforeArchive: false,
          completedAt: EARLIER,
        },
        next: { status: "canceled", columnId: "col-canceled" },
        now: NOW,
      }),
    ).toBe(EARLIER);
  });
});

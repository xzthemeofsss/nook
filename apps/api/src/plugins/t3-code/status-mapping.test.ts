import { describe, expect, it } from "vite-plus/test";
import {
  defaultT3StatusMappingsForColumns,
  isDoneColumn,
  resolveTargetColumnForT3Status,
} from "./status-mapping";

const defaultColumns = [
  { id: "c1", slug: "backlog", isFinal: false },
  { id: "c2", slug: "to-do", isFinal: false },
  { id: "c3", slug: "in-progress", isFinal: false },
  { id: "c4", slug: "in-review", isFinal: false },
  { id: "c5", slug: "done", isFinal: true },
  { id: "c6", slug: "canceled", isFinal: true },
];

describe("t3-code status mapping", () => {
  it("maps active runs to in-progress, settled to done, cancelled to canceled, and leaves waiting/completed unmapped", () => {
    const defaults = defaultT3StatusMappingsForColumns(defaultColumns);

    expect(defaults.running).toBe("in-progress");
    expect(defaults.queued).toBe("in-progress");
    expect(defaults.settled).toBe("done");
    expect(defaults.cancelled).toBe("canceled");
    expect(defaults.waiting).toBeUndefined();
    expect(defaults.interrupted).toBeUndefined();
    expect(defaults.completed).toBeUndefined();
    expect(defaults.failed).toBeUndefined();
    expect(defaults.idle).toBeUndefined();
  });

  it("blocks non-settled statuses from moving a task to a Done column even if explicitly configured", () => {
    const configuredMappings = {
      running: "in-progress",
      completed: "done",
      settled: "done",
    };

    expect(
      resolveTargetColumnForT3Status({
        t3Status: "completed",
        configuredMappings,
        columns: defaultColumns,
      }),
    ).toBeNull();

    expect(
      resolveTargetColumnForT3Status({
        t3Status: "completed",
        settled: true,
        configuredMappings,
        columns: defaultColumns,
      }),
    ).toEqual(defaultColumns[4]);

    expect(
      resolveTargetColumnForT3Status({
        t3Status: "settled",
        configuredMappings,
        columns: defaultColumns,
      }),
    ).toEqual(defaultColumns[4]);
  });

  it("identifies done columns separately from canceled final columns", () => {
    expect(isDoneColumn({ id: "c5", slug: "done", isFinal: true })).toBe(true);
    expect(isDoneColumn({ id: "c6", slug: "canceled", isFinal: true })).toBe(
      false,
    );
    expect(
      isDoneColumn({ id: "c3", slug: "in-progress", isFinal: false }),
    ).toBe(false);
  });

  it("returns null if an explicit mapping points to a deleted column", () => {
    expect(
      resolveTargetColumnForT3Status({
        t3Status: "running",
        configuredMappings: { running: "removed-column" },
        columns: defaultColumns,
      }),
    ).toBeNull();
  });
});

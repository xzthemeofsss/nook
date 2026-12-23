import { describe, expect, it } from "vite-plus/test";
import {
  defaultT3StatusMappingsForColumns,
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
  it("computes sensible default mappings for standard project columns", () => {
    const defaults = defaultT3StatusMappingsForColumns(defaultColumns);

    expect(defaults.running).toBe("in-progress");
    expect(defaults.queued).toBe("in-progress");
    expect(defaults.waiting).toBe("in-review");
    expect(defaults.completed).toBe("in-review");
    expect(defaults.cancelled).toBe("canceled");
    expect(defaults.failed).toBeUndefined();
    expect(defaults.idle).toBeUndefined();
  });

  it("falls back to done column when project has no in-review column", () => {
    const columnsWithoutReview = defaultColumns.filter(
      (col) => col.slug !== "in-review",
    );
    const defaults = defaultT3StatusMappingsForColumns(columnsWithoutReview);

    expect(defaults.completed).toBe("done");
    expect(defaults.waiting).toBe("in-progress");
  });

  it("honors explicit mappings and leaves unmapped statuses untouched once configured", () => {
    const configuredMappings = {
      running: "in-progress",
      completed: "done",
    };

    expect(
      resolveTargetColumnForT3Status({
        t3Status: "completed",
        configuredMappings,
        columns: defaultColumns,
      }),
    ).toEqual(defaultColumns[4]);

    expect(
      resolveTargetColumnForT3Status({
        t3Status: "waiting",
        configuredMappings,
        columns: defaultColumns,
      }),
    ).toBeNull();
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

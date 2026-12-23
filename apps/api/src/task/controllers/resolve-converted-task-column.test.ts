import { describe, expect, it } from "vite-plus/test";
import {
  resolveConvertedTaskColumn,
  type TargetProjectColumn,
} from "./resolve-converted-task-column";

const DEFAULT_COLUMNS: TargetProjectColumn[] = [
  { id: "col-backlog", slug: "backlog", isFinal: false, position: 0 },
  { id: "col-todo", slug: "to-do", isFinal: false, position: 1 },
  { id: "col-progress", slug: "in-progress", isFinal: false, position: 2 },
  { id: "col-done", slug: "done", isFinal: true, position: 3 },
  { id: "col-canceled", slug: "canceled", isFinal: true, position: 4 },
];

describe("resolveConvertedTaskColumn", () => {
  it("preserves archived and planned virtual statuses without a column id", () => {
    expect(
      resolveConvertedTaskColumn({
        currentStatus: "archived",
        wasCompleted: true,
        columns: DEFAULT_COLUMNS,
      }),
    ).toEqual({ status: "archived", columnId: null });

    expect(
      resolveConvertedTaskColumn({
        currentStatus: "planned",
        wasCompleted: false,
        columns: DEFAULT_COLUMNS,
      }),
    ).toEqual({ status: "planned", columnId: null });
  });

  it("matches default column slugs directly", () => {
    expect(
      resolveConvertedTaskColumn({
        currentStatus: "in-progress",
        wasCompleted: false,
        columns: DEFAULT_COLUMNS,
      }),
    ).toEqual({ status: "in-progress", columnId: "col-progress" });

    expect(
      resolveConvertedTaskColumn({
        currentStatus: "canceled",
        wasCompleted: true,
        columns: DEFAULT_COLUMNS,
      }),
    ).toEqual({ status: "canceled", columnId: "col-canceled" });
  });

  it("maps custom completed statuses to the first final column", () => {
    expect(
      resolveConvertedTaskColumn({
        currentStatus: "shipped",
        wasCompleted: true,
        columns: DEFAULT_COLUMNS,
      }),
    ).toEqual({ status: "done", columnId: "col-done" });
  });

  it("maps custom open statuses to to-do before falling back to the first open column", () => {
    expect(
      resolveConvertedTaskColumn({
        currentStatus: "in-review",
        wasCompleted: false,
        columns: DEFAULT_COLUMNS,
      }),
    ).toEqual({ status: "to-do", columnId: "col-todo" });

    const withoutTodo: TargetProjectColumn[] = [
      { id: "col-open", slug: "open", isFinal: false, position: 0 },
      { id: "col-done", slug: "done", isFinal: true, position: 1 },
    ];
    expect(
      resolveConvertedTaskColumn({
        currentStatus: "in-review",
        wasCompleted: false,
        columns: withoutTodo,
      }),
    ).toEqual({ status: "open", columnId: "col-open" });
  });
});

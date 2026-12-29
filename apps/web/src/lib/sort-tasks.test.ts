import { describe, expect, it } from "vite-plus/test";
import type Task from "@/types/task";
import { sortTasks } from "./sort-tasks";

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: overrides.id,
    number: 1,
    description: null,
    status: "to-do",
    priority: "no-priority",
    startDate: null,
    dueDate: null,
    completedAt: null,
    position: 0,
    createdAt: "2026-04-01T00:00:00.000Z",
    userId: null,
    assigneeId: null,
    assigneeName: null,
    projectId: "proj-1",
    ...overrides,
  };
}

describe("sortTasks", () => {
  it("returns the original array untouched for manual position sort", () => {
    const tasks = [
      makeTask({ id: "t-2", number: 2 }),
      makeTask({ id: "t-1", number: 1 }),
    ];

    expect(sortTasks(tasks, { field: "position", direction: "asc" })).toBe(
      tasks,
    );
  });

  it("sorts by task number in descending and ascending order without mutating input", () => {
    const tasks = [
      makeTask({ id: "a", number: 10 }),
      makeTask({ id: "b", number: 19 }),
      makeTask({ id: "c", number: 18 }),
    ];

    expect(
      sortTasks(tasks, { field: "number", direction: "desc" }).map((t) => t.id),
    ).toEqual(["b", "c", "a"]);
    expect(
      sortTasks(tasks, { field: "number", direction: "asc" }).map((t) => t.id),
    ).toEqual(["a", "c", "b"]);
    expect(tasks.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("sorts by priority with deterministic number desc then id asc tie-breaking", () => {
    const tasks = [
      makeTask({ id: "low-1", number: 1, priority: "low" }),
      makeTask({ id: "high-b", number: 5, priority: "high" }),
      makeTask({ id: "urgent-1", number: 2, priority: "urgent" }),
      makeTask({ id: "none-1", number: 9, priority: "no-priority" }),
      makeTask({ id: "high-a", number: 8, priority: "high" }),
      makeTask({ id: "high-tie-2", number: 5, priority: "high" }),
      makeTask({ id: "med-1", number: 3, priority: "medium" }),
    ];

    expect(
      sortTasks(tasks, { field: "priority", direction: "desc" }).map(
        (t) => t.id,
      ),
    ).toEqual([
      "urgent-1",
      "high-a",
      "high-b",
      "high-tie-2",
      "med-1",
      "low-1",
      "none-1",
    ]);

    expect(
      sortTasks(tasks, { field: "priority", direction: "asc" }).map(
        (t) => t.id,
      ),
    ).toEqual([
      "none-1",
      "low-1",
      "med-1",
      "high-a",
      "high-b",
      "high-tie-2",
      "urgent-1",
    ]);
  });

  it("sorts by completedAt with null/missing values always last in both directions", () => {
    const tasks = [
      makeTask({ id: "open-low", number: 3, completedAt: null }),
      makeTask({
        id: "done-old",
        number: 1,
        completedAt: "2026-04-05T10:00:00.000Z",
      }),
      makeTask({ id: "open-high", number: 9, completedAt: undefined }),
      makeTask({
        id: "done-new",
        number: 2,
        completedAt: "2026-04-17T10:00:00.000Z",
      }),
      makeTask({
        id: "done-mid",
        number: 4,
        completedAt: "2026-04-12T10:00:00.000Z",
      }),
    ];

    expect(
      sortTasks(tasks, { field: "completedAt", direction: "desc" }).map(
        (t) => t.id,
      ),
    ).toEqual(["done-new", "done-mid", "done-old", "open-high", "open-low"]);

    expect(
      sortTasks(tasks, { field: "completedAt", direction: "asc" }).map(
        (t) => t.id,
      ),
    ).toEqual(["done-old", "done-mid", "done-new", "open-high", "open-low"]);
  });

  it("sorts by dueDate with missing due dates always last in both directions", () => {
    const tasks = [
      makeTask({ id: "undated-1", number: 1, dueDate: null }),
      makeTask({ id: "later", number: 2, dueDate: "2026-05-10T00:00:00.000Z" }),
      makeTask({ id: "undated-2", number: 5, dueDate: null }),
      makeTask({
        id: "sooner",
        number: 3,
        dueDate: "2026-04-20T00:00:00.000Z",
      }),
    ];

    expect(
      sortTasks(tasks, { field: "dueDate", direction: "asc" }).map((t) => t.id),
    ).toEqual(["sooner", "later", "undated-2", "undated-1"]);

    expect(
      sortTasks(tasks, { field: "dueDate", direction: "desc" }).map(
        (t) => t.id,
      ),
    ).toEqual(["later", "sooner", "undated-2", "undated-1"]);
  });

  it("sorts by createdAt and title with tie-breaking", () => {
    const tasks = [
      makeTask({
        id: "t-1",
        number: 1,
        title: "Beta",
        createdAt: "2026-04-01T00:00:00.000Z",
      }),
      makeTask({
        id: "t-2",
        number: 4,
        title: "Alpha",
        createdAt: "2026-04-02T00:00:00.000Z",
      }),
      makeTask({
        id: "t-3",
        number: 7,
        title: "Alpha",
        createdAt: "2026-04-02T00:00:00.000Z",
      }),
    ];

    expect(
      sortTasks(tasks, { field: "createdAt", direction: "desc" }).map(
        (t) => t.id,
      ),
    ).toEqual(["t-3", "t-2", "t-1"]);

    expect(
      sortTasks(tasks, { field: "title", direction: "asc" }).map((t) => t.id),
    ).toEqual(["t-3", "t-2", "t-1"]);
  });
});

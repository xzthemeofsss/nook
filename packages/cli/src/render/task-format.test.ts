import { describe, expect, it } from "vite-plus/test";
import { statusStyle } from "./task-format.js";
import { makeUi } from "./ui.js";

describe("statusStyle", () => {
  const ui = makeUi({
    color: 1,
    unicode: true,
    animate: false,
    columns: 80,
    hyperlinks: false,
  });

  it("styles canceled columns as muted even when marked final", () => {
    expect(statusStyle(ui, "canceled", true)).toBe(ui.theme.muted);
    expect(statusStyle(ui, "cancelled", true)).toBe(ui.theme.muted);
    expect(statusStyle(ui, "canceled", false)).toBe(ui.theme.muted);
  });

  it("styles done and other final columns as done", () => {
    expect(statusStyle(ui, "done", true)).toBe(ui.theme.done);
    expect(statusStyle(ui, "done", false)).toBe(ui.theme.done);
    expect(statusStyle(ui, "shipped", true)).toBe(ui.theme.done);
  });

  it("styles built-in open columns and falls back to muted", () => {
    expect(statusStyle(ui, "backlog", false)).toBe(ui.theme.todo);
    expect(statusStyle(ui, "to-do", false)).toBe(ui.theme.todo);
    expect(statusStyle(ui, "in-progress", false)).toBe(ui.theme.progress);
    expect(statusStyle(ui, "in-review", false)).toBe(ui.theme.review);
    expect(statusStyle(ui, "custom", false)).toBe(ui.theme.muted);
  });
});

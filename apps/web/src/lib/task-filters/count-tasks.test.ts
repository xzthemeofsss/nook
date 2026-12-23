import { expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { countColumnTasks } from "./count-tasks";

const project = {
  columns: [{ tasks: [{}, {}] }, { tasks: [{}] }],
  plannedTasks: [{}],
  archivedTasks: [{}, {}],
} as unknown as ProjectWithTasks;

it("counts tasks across the project's displayed columns", () => {
  expect(countColumnTasks(project)).toBe(3);
  expect(countColumnTasks(null)).toBe(0);
});

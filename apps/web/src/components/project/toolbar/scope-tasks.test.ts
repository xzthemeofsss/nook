import { expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { scopeTasks } from "./scope-tasks";

const project = {
  columns: [{ slug: "to-do", tasks: [{ id: "board" }] }],
  plannedTasks: [{ id: "planned" }],
  archivedTasks: [{ id: "archived" }],
} as unknown as ProjectWithTasks;

const ids = (
  source: ProjectWithTasks | null,
  scope: Parameters<typeof scopeTasks>[1],
) => scopeTasks(source, scope).map((task) => task.id);

it("picks unified board and schedule tasks without duplicating planned columns", () => {
  expect(ids(project, "board")).toEqual(["board", "planned"]);
  expect(ids(project, "schedule")).toEqual(["board", "planned"]);
  const projected = {
    ...project,
    columns: [
      { slug: "planned", tasks: [{ id: "planned" }] },
      { slug: "to-do", tasks: [{ id: "board" }] },
    ],
  } as unknown as ProjectWithTasks;
  expect(ids(projected, "board")).toEqual(["planned", "board"]);
  expect(ids(null, "board")).toEqual([]);
});

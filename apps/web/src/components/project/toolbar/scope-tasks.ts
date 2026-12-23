import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";

export function scopeTasks(
  project: ProjectWithTasks | null | undefined,
  _scope: "board" | "schedule",
): Task[] {
  if (!project) return [];
  const boardTasks = project.columns.flatMap((column) => column.tasks);
  const hasPlannedColumn = project.columns.some(
    (column) => column.slug === "planned",
  );
  return hasPlannedColumn
    ? boardTasks
    : [...boardTasks, ...(project.plannedTasks ?? [])];
}

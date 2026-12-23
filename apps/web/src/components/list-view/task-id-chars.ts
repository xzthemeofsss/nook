import type { ProjectWithTasks } from "@/types/project";

/**
 * Characters in the widest `SLUG-123` id of the list. The rows reserve this
 * width so every title starts in the same column, like Linear's id column.
 */
export function taskIdChars(
  project: Pick<ProjectWithTasks, "slug" | "columns">,
) {
  let maxNumber = 0;
  for (const column of project.columns ?? []) {
    for (const task of column.tasks) {
      if (typeof task.number === "number" && task.number > maxNumber) {
        maxNumber = task.number;
      }
    }
  }
  return (project.slug?.length ?? 0) + 1 + String(maxNumber).length;
}

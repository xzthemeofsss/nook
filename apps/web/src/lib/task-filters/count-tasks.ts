import type { ProjectWithTasks } from "@/types/project";

type TaskSource = Pick<ProjectWithTasks, "columns">;

export function countColumnTasks(project: TaskSource | null | undefined) {
  return (
    project?.columns.reduce((sum, column) => sum + column.tasks.length, 0) ?? 0
  );
}

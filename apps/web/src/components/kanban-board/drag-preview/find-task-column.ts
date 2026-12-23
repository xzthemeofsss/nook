import type { ProjectWithTasks } from "@/types/project";
import { columnKey } from "../column-key";

type BoardColumn = ProjectWithTasks["columns"][number];

const VIRTUAL_BUCKETS: ReadonlyArray<{
  slug: "planned" | "archived";
  isFinal: boolean;
  tasks: (board: ProjectWithTasks) => BoardColumn["tasks"];
}> = [
  { slug: "planned", isFinal: false, tasks: (board) => board.plannedTasks },
  { slug: "archived", isFinal: true, tasks: (board) => board.archivedTasks },
];

export function findTaskColumn(
  board: ProjectWithTasks,
  id: string,
): BoardColumn | undefined {
  const match = board.columns.find(
    (column) =>
      columnKey(column) === id || column.tasks.some((task) => task.id === id),
  );
  if (match) {
    // Reorder writes can only address a status. Refuse ambiguous sources and
    // destinations, including a card used as a drop target.
    if (
      board.columns.some(
        (column) => column !== match && column.slug === match.slug,
      )
    )
      return;
    return match;
  }

  for (const bucket of VIRTUAL_BUCKETS) {
    if (board.columns.some((column) => column.slug === bucket.slug)) continue;
    const tasks = bucket.tasks(board) ?? [];
    if (bucket.slug === id || tasks.some((task) => task.id === id)) {
      return {
        id: bucket.slug,
        slug: bucket.slug,
        name: bucket.slug,
        icon: null,
        isFinal: bucket.isFinal,
        tasks,
      };
    }
  }
}

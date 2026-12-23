import { produce } from "immer";
import { columnKey } from "./column-key";
import { findTaskColumn } from "./drag-preview/find-task-column";
import type { ProjectWithTasks } from "@/types/project";
import { placeMovedTask } from "./place-moved-task";

type BoardColumn = ProjectWithTasks["columns"][number];

function resolveBucket(
  board: ProjectWithTasks,
  draft: ProjectWithTasks,
  column: BoardColumn,
) {
  const index = board.columns.indexOf(column);
  if (index !== -1) {
    const target = draft.columns[index];
    return {
      slug: target.slug,
      columnId: target.columnId ?? null,
      tasks: target.tasks,
    };
  }
  if (column.slug === "planned") {
    return { slug: "planned", columnId: null, tasks: draft.plannedTasks };
  }
  return { slug: "archived", columnId: null, tasks: draft.archivedTasks };
}

function tasksForColumn(board: ProjectWithTasks, column: BoardColumn) {
  const index = board.columns.indexOf(column);
  if (index !== -1) return board.columns[index].tasks;
  return column.slug === "planned" ? board.plannedTasks : board.archivedTasks;
}

export function moveBoardTask(
  project: ProjectWithTasks,
  activeId: string,
  overId: string,
  appendOnly = false,
  insertAfterTarget?: boolean,
  withPositions = true,
) {
  const source = findTaskColumn(project, activeId);
  const destination = findTaskColumn(project, overId);
  const sameColumn =
    source !== undefined &&
    destination !== undefined &&
    columnKey(source) === columnKey(destination);
  if (
    !source?.tasks.some((task) => task.id === activeId) ||
    !destination ||
    activeId === overId ||
    (appendOnly && sameColumn)
  )
    return null;
  const sourceIndexInBoard = project.columns.indexOf(source);
  const destinationIndexInBoard = project.columns.indexOf(destination);
  const next = produce(project, (draft) => {
    const from = resolveBucket(project, draft, source);
    const to = sameColumn ? from : resolveBucket(project, draft, destination);
    const sourceIndex = from.tasks.findIndex((task) => task.id === activeId);
    const [task] = from.tasks.splice(sourceIndex, 1);
    task.status = to.slug;
    if (!sameColumn && (to.columnId || task.columnId))
      task.columnId = to.columnId ?? null;
    let index = to.tasks.length;
    if (!appendOnly && overId !== columnKey(destination)) {
      index = to.tasks.findIndex((task) => task.id === overId);
      if (insertAfterTarget !== undefined) {
        index += insertAfterTarget ? 1 : 0;
      } else if (!sameColumn || sourceIndex <= index) {
        index += 1;
      }
    }
    to.tasks.splice(index, 0, task);
    if (withPositions) placeMovedTask(to.tasks, index, appendOnly);
  });
  const affectedKeys = new Set([columnKey(source), columnKey(destination)]);
  const affectedOldColumns = [
    ...project.columns.filter((column) => affectedKeys.has(columnKey(column))),
    ...(sourceIndexInBoard === -1 ? [source] : []),
    ...(!sameColumn && destinationIndexInBoard === -1 ? [destination] : []),
  ];
  const previous = new Map(
    affectedOldColumns
      .flatMap((column) => column.tasks)
      .map((task) => [task.id, task]),
  );
  const nextAffectedTasks = [
    ...(sourceIndexInBoard !== -1
      ? next.columns[sourceIndexInBoard].tasks
      : tasksForColumn(next, source)),
    ...(sameColumn
      ? []
      : destinationIndexInBoard !== -1
        ? next.columns[destinationIndexInBoard].tasks
        : tasksForColumn(next, destination)),
  ];
  const tasks = nextAffectedTasks
    .filter((task) => {
      const old = previous.get(task.id);
      return old?.position !== task.position || old.status !== task.status;
    })
    .map((task) => ({
      id: task.id,
      position: task.position ?? 0,
      ...(previous.get(task.id)?.status !== task.status
        ? { status: task.status }
        : {}),
    }));
  const expectedTasks = affectedOldColumns.flatMap((column) =>
    column.tasks.map((task) => ({
      id: task.id,
      position: task.position ?? null,
      status: task.status,
    })),
  );
  return { project: next, tasks, expectedTasks };
}

import type Task from "@/types/task";

export type SortField =
  | "position"
  | "number"
  | "priority"
  | "completedAt"
  | "createdAt"
  | "dueDate"
  | "title";

export type SortDirection = "asc" | "desc";

export type SortConfig = {
  field: SortField;
  direction: SortDirection;
};

const priorityOrder: Record<string, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function getPriorityValue(priority: string | null): number {
  if (!priority) return 0;
  return priorityOrder[priority] ?? 0;
}

function parseTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareNullableTimestamp(
  aValue: string | null | undefined,
  bValue: string | null | undefined,
  direction: SortDirection,
): number {
  const aTime = parseTimestamp(aValue);
  const bTime = parseTimestamp(bValue);
  if (aTime === null && bTime === null) return 0;
  if (aTime === null) return 1;
  if (bTime === null) return -1;
  return direction === "asc" ? aTime - bTime : bTime - aTime;
}

function compareTieBreaker(a: Task, b: Task): number {
  const numberDiff = (b.number ?? 0) - (a.number ?? 0);
  if (numberDiff !== 0) return numberDiff;
  return a.id.localeCompare(b.id);
}

export function sortTasks(tasks: Task[], config: SortConfig): Task[] {
  const { field, direction } = config;
  if (field === "position") {
    return tasks;
  }

  return [...tasks].sort((a, b) => {
    let primary = 0;

    switch (field) {
      case "priority": {
        const diff =
          getPriorityValue(a.priority) - getPriorityValue(b.priority);
        primary = direction === "asc" ? diff : -diff;
        break;
      }
      case "dueDate": {
        primary = compareNullableTimestamp(a.dueDate, b.dueDate, direction);
        break;
      }
      case "completedAt": {
        primary = compareNullableTimestamp(
          a.completedAt,
          b.completedAt,
          direction,
        );
        break;
      }
      case "createdAt": {
        const diff =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        primary = direction === "asc" ? diff : -diff;
        break;
      }
      case "title": {
        const diff = a.title.localeCompare(b.title);
        primary = direction === "asc" ? diff : -diff;
        break;
      }
      case "number": {
        const diff = (a.number ?? 0) - (b.number ?? 0);
        primary = direction === "asc" ? diff : -diff;
        break;
      }
      default: {
        const _exhaustive: never = field;
        return _exhaustive;
      }
    }

    return primary !== 0 ? primary : compareTieBreaker(a, b);
  });
}

import type { SortConfig, SortDirection, SortField } from "@/lib/sort-tasks";

export const SORT_FIELDS: SortField[] = [
  "position",
  "number",
  "priority",
  "completedAt",
  "createdAt",
  "dueDate",
  "title",
];

export const MANUAL_SORT: SortConfig = { field: "position", direction: "asc" };

const DEFAULT_DIRECTION_BY_FIELD: Record<SortField, SortDirection> = {
  position: "asc",
  number: "desc",
  priority: "desc",
  completedAt: "desc",
  createdAt: "desc",
  dueDate: "asc",
  title: "asc",
};

export function nextSortForField(field: SortField): SortConfig {
  if (field === "position") return MANUAL_SORT;
  return { field, direction: DEFAULT_DIRECTION_BY_FIELD[field] };
}

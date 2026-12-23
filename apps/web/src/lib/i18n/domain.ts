import i18n from "i18next";
import { DEFAULT_COLUMNS } from "@/constants/columns";

const DEFAULT_COLUMN_NAMES: Record<string, string> = {
  ...Object.fromEntries(
    DEFAULT_COLUMNS.map((column) => [column.id, column.name]),
  ),
  "in-review": "In Review",
};

export function getStatusLabel(status: string) {
  const fallback = toDisplayCase(status);
  return (
    i18n.t(`tasks:status.${status}`, {
      defaultValue: fallback,
    }) || fallback
  );
}

export function getStatusDisplayLabel(status: string, columnName?: string) {
  const defaultName = Object.hasOwn(DEFAULT_COLUMN_NAMES, status)
    ? DEFAULT_COLUMN_NAMES[status]
    : undefined;

  if (columnName) {
    if (defaultName && columnName === defaultName) {
      return getStatusLabel(status) || columnName;
    }

    return columnName;
  }

  return getStatusLabel(status);
}

export function getPriorityLabel(priority: string) {
  return i18n.t(`tasks:priority.${priority}`, {
    defaultValue: toDisplayCase(priority),
  });
}

function toDisplayCase(value: string) {
  return value
    .replace(/[-_]/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

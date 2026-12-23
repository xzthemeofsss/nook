import type { T3StatusMappings, T3ThreadStatus } from "./types";

export type ProjectColumnRef = {
  id: string;
  slug: string;
  isFinal: boolean;
};

const ACTIVE_RUN_STATUSES: readonly T3ThreadStatus[] = [
  "preparing",
  "queued",
  "starting",
  "running",
];

const CANCELLED_STATUSES: readonly T3ThreadStatus[] = [
  "cancelled",
  "rolled_back",
];

const CANCELED_SLUGS = new Set(["canceled", "cancelled"]);
const DONE_SLUGS = new Set(["done", "completed"]);

export function isDoneColumn(column: ProjectColumnRef): boolean {
  const slug = column.slug.toLowerCase();
  if (DONE_SLUGS.has(slug)) return true;
  return column.isFinal && !CANCELED_SLUGS.has(slug);
}

function findColumnBySlug(
  columns: readonly ProjectColumnRef[],
  candidates: readonly string[],
): ProjectColumnRef | undefined {
  for (const slug of candidates) {
    const match = columns.find((col) => col.slug === slug);
    if (match) return match;
  }
  return undefined;
}

/**
 * Computes default T3 thread status -> Nook column slug mappings for a
 * project's columns. Only the "settled" state maps to a Done column;
 * turn-level states (waiting, interrupted, completed) leave the task column
 * unchanged unless reopening from settled.
 */
export function defaultT3StatusMappingsForColumns(
  columns: readonly ProjectColumnRef[],
): T3StatusMappings {
  const mappings: T3StatusMappings = {};

  const inProgressCol = findColumnBySlug(columns, ["in-progress", "doing"]);
  const doneCol =
    findColumnBySlug(columns, ["done", "completed"]) ??
    columns.find((col) => isDoneColumn(col));
  const canceledCol = findColumnBySlug(columns, ["canceled", "cancelled"]);

  if (inProgressCol) {
    for (const status of ACTIVE_RUN_STATUSES) {
      mappings[status] = inProgressCol.slug;
    }
  }

  if (doneCol) {
    mappings.settled = doneCol.slug;
  }

  if (canceledCol) {
    for (const status of CANCELLED_STATUSES) {
      mappings[status] = canceledCol.slug;
    }
  }

  return mappings;
}

/**
 * Resolves which Nook column a T3 thread status should move a task into.
 * Enforces two domain invariants:
 * 1. A task can only transition to a Done column when the T3 Code thread is
 *    settled (`t3Status === "settled"` or `settled === true`).
 * 2. When a previously settled thread is unsettled/reopened (to any non-cancelled
 *    status), the task is restored to the project's active In Progress column.
 */
export function resolveTargetColumnForT3Status({
  t3Status,
  settled,
  previousStatus,
  currentColumnIsDone = false,
  configuredMappings,
  columns,
  useDefaultFallback = true,
}: {
  t3Status: T3ThreadStatus;
  settled?: boolean;
  previousStatus?: T3ThreadStatus | null;
  currentColumnIsDone?: boolean;
  configuredMappings?: T3StatusMappings;
  columns: readonly ProjectColumnRef[];
  useDefaultFallback?: boolean;
}): ProjectColumnRef | null {
  const effectiveStatus: T3ThreadStatus =
    settled === true ? "settled" : t3Status;
  const isSettled = effectiveStatus === "settled";
  const isCancelled = CANCELLED_STATUSES.includes(effectiveStatus);
  const reopenedFromSettled =
    !isSettled &&
    !isCancelled &&
    (previousStatus === "settled" ||
      (settled === false && currentColumnIsDone));

  const guardDoneTransition = (
    column: ProjectColumnRef | undefined,
  ): ProjectColumnRef | null => {
    if (!column) return null;
    if (isDoneColumn(column) && !isSettled) {
      return null;
    }
    return column;
  };

  const resolveActiveColumn = (): ProjectColumnRef | null => {
    const activeSlug =
      configuredMappings?.running ??
      defaultT3StatusMappingsForColumns(columns).running;
    if (!activeSlug) return null;
    return guardDoneTransition(columns.find((col) => col.slug === activeSlug));
  };

  const explicitSlug = configuredMappings?.[effectiveStatus];
  if (explicitSlug) {
    const explicitColumn = guardDoneTransition(
      columns.find((col) => col.slug === explicitSlug),
    );
    if (explicitColumn) return explicitColumn;
    if (reopenedFromSettled) return resolveActiveColumn();
    return null;
  }

  if (reopenedFromSettled) {
    return resolveActiveColumn();
  }

  if (!useDefaultFallback) {
    return null;
  }

  if (configuredMappings && Object.keys(configuredMappings).length > 0) {
    // Allow "settled" to fall back to the project's Done column even when the
    // user customized other mappings without explicitly adding a "settled" key.
    if (!isSettled) {
      return null;
    }
  }

  const defaults = defaultT3StatusMappingsForColumns(columns);
  const defaultSlug = defaults[effectiveStatus];
  if (!defaultSlug) return null;

  return guardDoneTransition(columns.find((col) => col.slug === defaultSlug));
}

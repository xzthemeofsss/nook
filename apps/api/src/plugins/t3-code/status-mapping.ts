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

const WAITING_STATUSES: readonly T3ThreadStatus[] = ["waiting", "interrupted"];

const CANCELLED_STATUSES: readonly T3ThreadStatus[] = [
  "cancelled",
  "rolled_back",
];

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
 * Computes reasonable default T3 thread status -> Nook column slug mappings
 * for a project's current columns.
 */
export function defaultT3StatusMappingsForColumns(
  columns: readonly ProjectColumnRef[],
): T3StatusMappings {
  const mappings: T3StatusMappings = {};

  const inProgressCol = findColumnBySlug(columns, ["in-progress", "doing"]);
  const reviewCol = findColumnBySlug(columns, [
    "in-review",
    "review",
    "in-progress",
  ]);
  const completedCol =
    findColumnBySlug(columns, ["in-review", "done", "completed"]) ??
    columns.find((col) => col.isFinal);
  const canceledCol = findColumnBySlug(columns, ["canceled", "cancelled"]);

  if (inProgressCol) {
    for (const status of ACTIVE_RUN_STATUSES) {
      mappings[status] = inProgressCol.slug;
    }
  }

  if (reviewCol) {
    for (const status of WAITING_STATUSES) {
      mappings[status] = reviewCol.slug;
    }
  }

  if (completedCol) {
    mappings.completed = completedCol.slug;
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
 * Explicit mappings take precedence over column-derived defaults.
 * Returns null if the status is unmapped or points to a non-existent column.
 */
export function resolveTargetColumnForT3Status({
  t3Status,
  configuredMappings,
  columns,
  useDefaultFallback = true,
}: {
  t3Status: T3ThreadStatus;
  configuredMappings?: T3StatusMappings;
  columns: readonly ProjectColumnRef[];
  useDefaultFallback?: boolean;
}): ProjectColumnRef | null {
  const explicitSlug = configuredMappings?.[t3Status];
  if (explicitSlug) {
    return columns.find((col) => col.slug === explicitSlug) ?? null;
  }

  if (!useDefaultFallback) {
    return null;
  }

  // Only fall back to defaults when the user hasn't explicitly configured any
  // status mappings yet. Once explicit mappings exist, unmapped statuses are
  // intentionally left alone.
  if (configuredMappings && Object.keys(configuredMappings).length > 0) {
    return null;
  }

  const defaults = defaultT3StatusMappingsForColumns(columns);
  const defaultSlug = defaults[t3Status];
  if (!defaultSlug) return null;

  return columns.find((col) => col.slug === defaultSlug) ?? null;
}

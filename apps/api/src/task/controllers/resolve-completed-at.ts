import { and, eq } from "drizzle-orm";
import type db from "../../database";
import { columnTable } from "../../database/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type WorkflowColumnState = {
  id: string;
  slug: string;
  isFinal: boolean;
};

export function resolveCompletedAt({
  wasFinal,
  isFinal,
  existingCompletedAt,
  now = new Date(),
}: {
  wasFinal: boolean;
  isFinal: boolean;
  existingCompletedAt: Date | null;
  now?: Date;
}): Date | null {
  if (!wasFinal && isFinal) return now;
  if (wasFinal && isFinal) return existingCompletedAt ?? now;
  return null;
}

export function isFinalFromColumns(
  columns: readonly WorkflowColumnState[],
  status: string,
  columnId: string | null,
  completedBeforeArchive = false,
): boolean {
  if (status === "archived") return completedBeforeArchive;
  if (status === "planned") return false;

  if (columnId) {
    const matched = columns.find((column) => column.id === columnId);
    if (matched) return matched.isFinal;
  }

  const bySlug = columns.filter((column) => column.slug === status);
  return bySlug.length > 0 && bySlug.every((column) => column.isFinal);
}

export function resolveTaskTransitionCompletedAt({
  columns,
  before,
  next,
  now = new Date(),
}: {
  columns: readonly WorkflowColumnState[];
  before: {
    status: string;
    columnId: string | null;
    completedBeforeArchive: boolean;
    completedAt: Date | null;
  };
  next: {
    status: string;
    columnId: string | null;
  };
  now?: Date;
}): Date | null {
  const wasFinal = isFinalFromColumns(
    columns,
    before.status,
    before.columnId,
    before.completedBeforeArchive,
  );
  const isFinal =
    next.status === "archived"
      ? wasFinal
      : isFinalFromColumns(columns, next.status, next.columnId, false);

  return resolveCompletedAt({
    wasFinal,
    isFinal,
    existingCompletedAt: before.completedAt,
    now,
  });
}

export async function isFinalColumnState(
  tx: Transaction,
  projectId: string,
  status: string,
  columnId: string | null,
  completedBeforeArchive = false,
): Promise<boolean> {
  if (status === "archived") return completedBeforeArchive;
  if (status === "planned") return false;

  if (columnId) {
    const [column] = await tx
      .select({ isFinal: columnTable.isFinal })
      .from(columnTable)
      .where(
        and(eq(columnTable.id, columnId), eq(columnTable.projectId, projectId)),
      )
      .limit(1);
    if (column) return column.isFinal;
  }

  const bySlug = await tx
    .select({ isFinal: columnTable.isFinal })
    .from(columnTable)
    .where(
      and(eq(columnTable.projectId, projectId), eq(columnTable.slug, status)),
    );

  return bySlug.length > 0 && bySlug.every((column) => column.isFinal);
}

export async function resolveNextCompletedAt(
  tx: Transaction,
  before: {
    projectId: string;
    status: string;
    columnId: string | null;
    completedBeforeArchive: boolean;
    completedAt: Date | null;
  },
  next: {
    status: string;
    columnId: string | null;
  },
  now = new Date(),
): Promise<Date | null> {
  const wasFinal = await isFinalColumnState(
    tx,
    before.projectId,
    before.status,
    before.columnId,
    before.completedBeforeArchive,
  );
  const isFinal =
    next.status === "archived"
      ? wasFinal
      : await isFinalColumnState(
          tx,
          before.projectId,
          next.status,
          next.columnId,
          false,
        );

  return resolveCompletedAt({
    wasFinal,
    isFinal,
    existingCompletedAt: before.completedAt,
    now,
  });
}

export type TargetProjectColumn = {
  id: string;
  slug: string;
  isFinal: boolean;
  position: number;
};

export function resolveConvertedTaskColumn({
  currentStatus,
  wasCompleted,
  columns,
}: {
  currentStatus: string;
  wasCompleted: boolean;
  columns: readonly TargetProjectColumn[];
}): { status: string; columnId: string | null } {
  if (currentStatus === "archived") {
    return { status: "archived", columnId: null };
  }

  if (currentStatus === "planned") {
    return { status: "planned", columnId: null };
  }

  const exactMatch = columns.find((col) => col.slug === currentStatus);
  if (exactMatch) {
    return { status: exactMatch.slug, columnId: exactMatch.id };
  }

  if (wasCompleted) {
    const finalColumn = columns.find((col) => col.isFinal) ?? columns[0];
    if (finalColumn) {
      return { status: finalColumn.slug, columnId: finalColumn.id };
    }
  }

  const defaultOpenColumn =
    columns.find((col) => col.slug === "to-do" && !col.isFinal) ??
    columns.find((col) => !col.isFinal) ??
    columns[0];

  if (!defaultOpenColumn) {
    return { status: currentStatus, columnId: null };
  }

  return { status: defaultOpenColumn.slug, columnId: defaultOpenColumn.id };
}

import type { ProjectWithTasks } from "@/types/project";

type BoardColumn = ProjectWithTasks["columns"][number];

export function isVirtualColumn(
  column: Pick<BoardColumn, "columnId" | "slug">,
) {
  return (
    !column.columnId &&
    (column.slug === "planned" || column.slug === "archived")
  );
}

export function withVirtualColumns(
  project: ProjectWithTasks,
  options: {
    showPlanned: boolean;
    showArchived: boolean;
    plannedLabel: string;
    archivedLabel: string;
  },
): ProjectWithTasks {
  const { showPlanned, showArchived, plannedLabel, archivedLabel } = options;
  const hasPlannedColumn = project.columns.some(
    (column) => column.slug === "planned",
  );
  const hasArchivedColumn = project.columns.some(
    (column) => column.slug === "archived",
  );
  const includePlanned = showPlanned && !hasPlannedColumn;
  const includeArchived = showArchived && !hasArchivedColumn;

  if (!includePlanned && !includeArchived) return project;

  const columns: BoardColumn[] = [
    ...(includePlanned
      ? [
          {
            id: "planned",
            slug: "planned",
            name: plannedLabel,
            icon: null,
            isFinal: false,
            tasks: project.plannedTasks ?? [],
          },
        ]
      : []),
    ...project.columns,
    ...(includeArchived
      ? [
          {
            id: "archived",
            slug: "archived",
            name: archivedLabel,
            icon: null,
            isFinal: true,
            tasks: project.archivedTasks ?? [],
          },
        ]
      : []),
  ];

  return {
    ...project,
    columns,
  };
}

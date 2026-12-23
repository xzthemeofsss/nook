import type getProjects from "@/fetchers/project/get-projects";

export type ProjectListItem = NonNullable<
  Awaited<ReturnType<typeof getProjects>>
>[number];

export type ProjectLifecycleStatus =
  | "inProgress"
  | "notStarted"
  | "complete"
  | "archived";

export type ProjectViewTab = "all" | ProjectLifecycleStatus;

export type ProjectSortField =
  | "manual"
  | "name"
  | "status"
  | "progress"
  | "tasks"
  | "dueDate"
  | "createdAt";

export type ProjectSortDirection = "asc" | "desc";

export type ProjectSort = {
  field: ProjectSortField;
  direction: ProjectSortDirection;
};

export type ProjectDueFilter = "all" | "withDueDate" | "overdue" | "noDueDate";
export type ProjectVisibilityFilter = "all" | "public" | "private";

export type ProjectColumnKey =
  | "key"
  | "targetDate"
  | "tasks"
  | "status"
  | "createdAt";

export type ProjectVisibleColumns = Record<ProjectColumnKey, boolean>;

export type ProjectListFilters = {
  status: ProjectLifecycleStatus[];
  due: ProjectDueFilter;
  visibility: ProjectVisibilityFilter;
  search: string;
};

export const DEFAULT_PROJECT_FILTERS: ProjectListFilters = {
  status: [],
  due: "all",
  visibility: "all",
  search: "",
};

export const DEFAULT_PROJECT_SORT: ProjectSort = {
  field: "manual",
  direction: "asc",
};

export const DEFAULT_PROJECT_COLUMNS: ProjectVisibleColumns = {
  key: true,
  targetDate: true,
  tasks: true,
  status: true,
  createdAt: false,
};

const STATUS_ORDER: Record<ProjectLifecycleStatus, number> = {
  inProgress: 0,
  notStarted: 1,
  complete: 2,
  archived: 3,
};

function startOfLocalDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

function toTimestamp(value: string | Date | null | undefined): number | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function getProjectLifecycleStatus(
  project: Pick<ProjectListItem, "archivedAt" | "statistics">,
): ProjectLifecycleStatus {
  if (project.archivedAt) return "archived";
  if (project.statistics.totalTasks === 0) return "notStarted";
  if (project.statistics.completionPercentage >= 100) return "complete";
  return "inProgress";
}

export function isProjectOverdue(
  project: Pick<ProjectListItem, "archivedAt" | "statistics">,
  now: Date = new Date(),
): boolean {
  if (project.archivedAt) return false;
  if (project.statistics.completionPercentage >= 100) return false;
  const dueTimestamp = toTimestamp(project.statistics.dueDate);
  if (dueTimestamp === null) return false;
  return dueTimestamp < startOfLocalDay(now);
}

export function countProjectsByTab(
  projects: ReadonlyArray<ProjectListItem>,
): Record<ProjectViewTab, number> {
  const counts: Record<ProjectViewTab, number> = {
    all: 0,
    inProgress: 0,
    notStarted: 0,
    complete: 0,
    archived: 0,
  };

  for (const project of projects) {
    const status = getProjectLifecycleStatus(project);
    counts[status] += 1;
    if (status !== "archived") {
      counts.all += 1;
    }
  }

  return counts;
}

export function countActiveProjectFilters(filters: ProjectListFilters): number {
  let count = 0;
  if (filters.status.length > 0) count += 1;
  if (filters.due !== "all") count += 1;
  if (filters.visibility !== "all") count += 1;
  return count;
}

export function canManualReorderProjects(
  tab: ProjectViewTab,
  filters: ProjectListFilters,
  sort: ProjectSort,
): boolean {
  return (
    tab === "all" &&
    sort.field === "manual" &&
    countActiveProjectFilters(filters) === 0 &&
    filters.search.trim() === ""
  );
}

export function filterProjects(
  projects: ReadonlyArray<ProjectListItem>,
  tab: ProjectViewTab,
  filters: ProjectListFilters,
  now: Date = new Date(),
): ProjectListItem[] {
  const normalizedQuery = filters.search.trim().toLowerCase();

  return projects.filter((project) => {
    const status = getProjectLifecycleStatus(project);

    if (tab === "all") {
      const explicitArchived = filters.status.includes("archived");
      if (status === "archived" && !explicitArchived) return false;
    } else if (status !== tab) {
      return false;
    }

    if (filters.status.length > 0 && !filters.status.includes(status)) {
      return false;
    }

    if (filters.due === "withDueDate" && !project.statistics.dueDate) {
      return false;
    }
    if (filters.due === "noDueDate" && project.statistics.dueDate) {
      return false;
    }
    if (filters.due === "overdue" && !isProjectOverdue(project, now)) {
      return false;
    }

    if (filters.visibility === "public" && !project.isPublic) {
      return false;
    }
    if (filters.visibility === "private" && project.isPublic) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [project.name, project.slug, project.description ?? ""]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });
}

export function toggleProjectSortColumn(
  current: ProjectSort,
  field: Exclude<ProjectSortField, "manual">,
): ProjectSort {
  const initialDirection: ProjectSortDirection =
    field === "name" ? "asc" : "desc";
  if (current.field !== field) {
    return { field, direction: initialDirection };
  }
  if (current.direction === initialDirection) {
    return {
      field,
      direction: initialDirection === "asc" ? "desc" : "asc",
    };
  }
  return DEFAULT_PROJECT_SORT;
}

export function sortProjects(
  projects: ReadonlyArray<ProjectListItem>,
  sort: ProjectSort,
): ProjectListItem[] {
  if (sort.field === "manual") {
    return [...projects];
  }

  const multiplier = sort.direction === "asc" ? 1 : -1;

  return [...projects].sort((a, b) => {
    let diff = 0;

    switch (sort.field) {
      case "name":
        diff = a.name.localeCompare(b.name);
        break;
      case "status":
        diff =
          STATUS_ORDER[getProjectLifecycleStatus(a)] -
          STATUS_ORDER[getProjectLifecycleStatus(b)];
        break;
      case "progress":
        diff =
          a.statistics.completionPercentage - b.statistics.completionPercentage;
        break;
      case "tasks":
        diff = a.statistics.totalTasks - b.statistics.totalTasks;
        break;
      case "dueDate": {
        const aTime = toTimestamp(a.statistics.dueDate);
        const bTime = toTimestamp(b.statistics.dueDate);
        if (aTime === null && bTime === null) diff = 0;
        else if (aTime === null) return 1;
        else if (bTime === null) return -1;
        else diff = aTime - bTime;
        break;
      }
      case "createdAt": {
        const aTime = toTimestamp(a.createdAt) ?? 0;
        const bTime = toTimestamp(b.createdAt) ?? 0;
        diff = aTime - bTime;
        break;
      }
    }

    if (diff !== 0) return diff * multiplier;
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}

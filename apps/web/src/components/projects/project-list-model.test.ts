import { describe, expect, it } from "vite-plus/test";
import {
  canManualReorderProjects,
  countActiveProjectFilters,
  countProjectsByTab,
  DEFAULT_PROJECT_FILTERS,
  DEFAULT_PROJECT_SORT,
  filterProjects,
  getProjectLifecycleStatus,
  isProjectOverdue,
  type ProjectListItem,
  sortProjects,
  toggleProjectSortColumn,
} from "./project-list-model";

function makeProject(
  overrides: Partial<ProjectListItem> & { id: string; name: string },
): ProjectListItem {
  return {
    id: overrides.id,
    workspaceId: "ws-1",
    slug: overrides.slug ?? overrides.id.toUpperCase(),
    icon: "Layout",
    name: overrides.name,
    description: overrides.description ?? null,
    createdAt: overrides.createdAt ?? "2026-01-10T00:00:00.000Z",
    isPublic: overrides.isPublic ?? false,
    includeSubtasks: true,
    archivedAt: overrides.archivedAt ?? null,
    lastTaskNumber: 0,
    position: 0,
    backgroundObjectKey: null,
    backgroundMimeType: null,
    backgroundVersion: null,
    statistics: overrides.statistics ?? {
      completionPercentage: 0,
      totalTasks: 0,
      openTasks: 0,
      dueDate: null,
    },
    archivedTasks: [],
    plannedTasks: [],
    columns: [],
  } as ProjectListItem;
}

const sampleProjects: ProjectListItem[] = [
  makeProject({
    id: "p1",
    name: "Jude Agent",
    slug: "JUDE",
    description: "Autonomous workflow engine",
    createdAt: "2026-02-01T00:00:00.000Z",
    isPublic: true,
    statistics: {
      totalTasks: 17,
      openTasks: 6,
      completionPercentage: 65,
      dueDate: "2026-03-01T00:00:00.000Z",
    },
  }),
  makeProject({
    id: "p2",
    name: "Apollo Portal",
    slug: "APO",
    createdAt: "2026-01-15T00:00:00.000Z",
    statistics: {
      totalTasks: 0,
      openTasks: 0,
      completionPercentage: 0,
      dueDate: null,
    },
  }),
  makeProject({
    id: "p3",
    name: "HomeLab",
    slug: "LAB",
    createdAt: "2026-03-05T00:00:00.000Z",
    statistics: {
      totalTasks: 5,
      openTasks: 0,
      completionPercentage: 100,
      dueDate: "2026-02-20T00:00:00.000Z",
    },
  }),
  makeProject({
    id: "p4",
    name: "Legacy Migration",
    slug: "LEG",
    archivedAt: "2026-02-10T00:00:00.000Z",
    statistics: {
      totalTasks: 12,
      openTasks: 7,
      completionPercentage: 40,
      dueDate: "2026-01-01T00:00:00.000Z",
    },
  }),
];

const referenceNow = new Date(2026, 2, 10);

describe("project-list-model", () => {
  it("classifies lifecycle statuses from real archive and task statistics", () => {
    expect(getProjectLifecycleStatus(sampleProjects[0])).toBe("inProgress");
    expect(getProjectLifecycleStatus(sampleProjects[1])).toBe("notStarted");
    expect(getProjectLifecycleStatus(sampleProjects[2])).toBe("complete");
    expect(getProjectLifecycleStatus(sampleProjects[3])).toBe("archived");
  });

  it("marks only incomplete, non-archived past-due projects as overdue", () => {
    expect(isProjectOverdue(sampleProjects[0], referenceNow)).toBe(true);
    expect(isProjectOverdue(sampleProjects[1], referenceNow)).toBe(false);
    expect(isProjectOverdue(sampleProjects[2], referenceNow)).toBe(false);
    expect(isProjectOverdue(sampleProjects[3], referenceNow)).toBe(false);
  });

  it("counts active tabs separately from archived projects", () => {
    expect(countProjectsByTab(sampleProjects)).toEqual({
      all: 3,
      inProgress: 1,
      notStarted: 1,
      complete: 1,
      archived: 1,
    });
  });

  it("filters by view tab, due state, visibility, and search query", () => {
    expect(
      filterProjects(sampleProjects, "all", DEFAULT_PROJECT_FILTERS).map(
        (p) => p.id,
      ),
    ).toEqual(["p1", "p2", "p3"]);

    expect(
      filterProjects(sampleProjects, "archived", DEFAULT_PROJECT_FILTERS).map(
        (p) => p.id,
      ),
    ).toEqual(["p4"]);

    expect(
      filterProjects(
        sampleProjects,
        "all",
        { ...DEFAULT_PROJECT_FILTERS, due: "overdue" },
        referenceNow,
      ).map((p) => p.id),
    ).toEqual(["p1"]);

    expect(
      filterProjects(sampleProjects, "all", {
        ...DEFAULT_PROJECT_FILTERS,
        visibility: "public",
      }).map((p) => p.id),
    ).toEqual(["p1"]);

    expect(
      filterProjects(sampleProjects, "all", {
        ...DEFAULT_PROJECT_FILTERS,
        search: "autonomous",
      }).map((p) => p.id),
    ).toEqual(["p1"]);
  });

  it("sorts projects by tasks, progress, name, and target date with nulls last", () => {
    expect(
      sortProjects(sampleProjects, { field: "tasks", direction: "desc" }).map(
        (p) => p.id,
      ),
    ).toEqual(["p1", "p4", "p3", "p2"]);

    expect(
      sortProjects(sampleProjects, {
        field: "dueDate",
        direction: "asc",
      }).map((p) => p.id),
    ).toEqual(["p4", "p3", "p1", "p2"]);

    expect(
      sortProjects(sampleProjects, { field: "name", direction: "asc" }).map(
        (p) => p.id,
      ),
    ).toEqual(["p2", "p3", "p1", "p4"]);
  });

  it("allows manual reorder only in default unfiltered manual view", () => {
    expect(
      canManualReorderProjects(
        "all",
        DEFAULT_PROJECT_FILTERS,
        DEFAULT_PROJECT_SORT,
      ),
    ).toBe(true);
    expect(
      canManualReorderProjects(
        "inProgress",
        DEFAULT_PROJECT_FILTERS,
        DEFAULT_PROJECT_SORT,
      ),
    ).toBe(false);
    expect(
      canManualReorderProjects(
        "all",
        { ...DEFAULT_PROJECT_FILTERS, search: "jude" },
        DEFAULT_PROJECT_SORT,
      ),
    ).toBe(false);
    expect(
      canManualReorderProjects("all", DEFAULT_PROJECT_FILTERS, {
        field: "tasks",
        direction: "desc",
      }),
    ).toBe(false);
    expect(
      countActiveProjectFilters({
        status: ["inProgress"],
        due: "overdue",
        visibility: "all",
        search: "",
      }),
    ).toBe(2);
  });

  it("cycles column sort through both directions before resetting to manual", () => {
    const nameAsc = toggleProjectSortColumn(DEFAULT_PROJECT_SORT, "name");
    expect(nameAsc).toEqual({ field: "name", direction: "asc" });
    const nameDesc = toggleProjectSortColumn(nameAsc, "name");
    expect(nameDesc).toEqual({ field: "name", direction: "desc" });
    expect(toggleProjectSortColumn(nameDesc, "name")).toEqual(
      DEFAULT_PROJECT_SORT,
    );

    const tasksDesc = toggleProjectSortColumn(DEFAULT_PROJECT_SORT, "tasks");
    expect(tasksDesc).toEqual({ field: "tasks", direction: "desc" });
    const tasksAsc = toggleProjectSortColumn(tasksDesc, "tasks");
    expect(tasksAsc).toEqual({ field: "tasks", direction: "asc" });
    expect(toggleProjectSortColumn(tasksAsc, "tasks")).toEqual(
      DEFAULT_PROJECT_SORT,
    );
  });
});

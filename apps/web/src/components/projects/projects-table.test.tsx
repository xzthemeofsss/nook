import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  DEFAULT_PROJECT_COLUMNS,
  DEFAULT_PROJECT_SORT,
  type ProjectListItem,
} from "./project-list-model";
import { ProjectsFilterBar } from "./projects-filter-bar";
import { ProjectsTable } from "./projects-table";

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

function makeProject(
  overrides: Partial<ProjectListItem> & { id: string; name: string },
): ProjectListItem {
  return {
    id: overrides.id,
    workspaceId: "ws-1",
    slug: overrides.slug ?? "NOK",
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
      completionPercentage: 65,
      totalTasks: 17,
      openTasks: 6,
      dueDate: "2026-09-20T00:00:00.000Z",
    },
    archivedTasks: [],
    plannedTasks: [],
    columns: [],
  } as ProjectListItem;
}

describe("ProjectsTable", () => {
  it("renders real project fields, sorts on header click, and opens on row click", () => {
    const onSortColumn = vi.fn();
    const onOpenProject = vi.fn();
    const projects = [
      makeProject({
        id: "p1",
        name: "Jude Agent",
        slug: "JUDE",
        description: "Core runtime",
        statistics: {
          totalTasks: 17,
          openTasks: 6,
          completionPercentage: 65,
          dueDate: "2026-09-20T00:00:00.000Z",
        },
      }),
    ];

    render(
      <ProjectsTable
        projects={projects}
        canReorder={false}
        canDelete={true}
        sort={DEFAULT_PROJECT_SORT}
        columns={DEFAULT_PROJECT_COLUMNS}
        onSortColumn={onSortColumn}
        onOpenProject={onOpenProject}
        onCopyLink={vi.fn()}
        onOpenSettings={vi.fn()}
        onRequestDelete={vi.fn()}
        onReorderEnd={vi.fn()}
      />,
    );

    expect(screen.getByText("Jude Agent")).toBeVisible();
    expect(screen.getByText("JUDE")).toBeVisible();
    expect(screen.getByText("Core runtime")).toBeVisible();
    expect(screen.getByText("17")).toBeVisible();
    expect(screen.getByText("65%")).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: "workspace:projects.columns.tasks" }),
    );
    expect(onSortColumn).toHaveBeenCalledWith("tasks");

    fireEvent.click(screen.getByText("Jude Agent"));
    expect(onOpenProject).toHaveBeenCalledWith("p1");
  });
});

describe("ProjectsFilterBar", () => {
  it("renders active filter chips and clears filters", () => {
    const onFiltersChange = vi.fn();
    const onClear = vi.fn();

    render(
      <ProjectsFilterBar
        filters={{
          status: ["inProgress"],
          due: "overdue",
          visibility: "public",
          search: "",
        }}
        onFiltersChange={onFiltersChange}
        onClear={onClear}
      />,
    );

    expect(
      screen.getByText("workspace:projects.projectStatus.inProgress"),
    ).toBeVisible();
    expect(
      screen.getByText("workspace:projects.filters.due.overdue"),
    ).toBeVisible();
    expect(
      screen.getByText("workspace:projects.filters.visibility.public"),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: "common:actions.clearAll" }),
    );
    expect(onClear).toHaveBeenCalledOnce();
  });
});

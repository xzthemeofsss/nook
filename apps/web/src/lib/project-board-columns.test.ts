import { describe, expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";
import { isVirtualColumn, withVirtualColumns } from "./project-board-columns";

const makeTask = (id: string, status: string): Task =>
  ({ id, title: id, status }) as Task;

const baseProject = (): ProjectWithTasks =>
  ({
    id: "p1",
    name: "Project",
    slug: "PRJ",
    workspaceId: "w1",
    columns: [
      {
        id: "to-do",
        columnId: "col-1",
        slug: "to-do",
        name: "To Do",
        isFinal: false,
        tasks: [makeTask("t1", "to-do")],
      },
    ],
    plannedTasks: [makeTask("p1", "planned")],
    archivedTasks: [makeTask("a1", "archived")],
  }) as unknown as ProjectWithTasks;

describe("withVirtualColumns", () => {
  it("returns the same reference when no virtual columns are requested", () => {
    const project = baseProject();
    const result = withVirtualColumns(project, {
      showPlanned: false,
      showArchived: false,
      plannedLabel: "Planned",
      archivedLabel: "Archived",
    });
    expect(result).toBe(project);
  });

  it("prepends Planned and appends Archived when requested", () => {
    const project = baseProject();
    const result = withVirtualColumns(project, {
      showPlanned: true,
      showArchived: true,
      plannedLabel: "Planned",
      archivedLabel: "Archived",
    });

    expect(result.columns.map((column) => column.slug)).toEqual([
      "planned",
      "to-do",
      "archived",
    ]);
    expect(result.columns[0]?.tasks.map((task) => task.id)).toEqual(["p1"]);
    expect(result.columns[2]?.tasks.map((task) => task.id)).toEqual(["a1"]);
    expect(isVirtualColumn(result.columns[0]!)).toBe(true);
    expect(isVirtualColumn(result.columns[1]!)).toBe(false);
    expect(isVirtualColumn(result.columns[2]!)).toBe(true);
  });

  it("does not duplicate a workflow column whose slug is already planned or archived", () => {
    const project = baseProject();
    project.columns.push({
      id: "planned",
      columnId: "col-planned",
      slug: "planned",
      name: "Custom Planned",
      icon: null,
      isFinal: false,
      tasks: [],
    });

    const result = withVirtualColumns(project, {
      showPlanned: true,
      showArchived: false,
      plannedLabel: "Planned",
      archivedLabel: "Archived",
    });

    expect(result).toBe(project);
    expect(isVirtualColumn(project.columns[1]!)).toBe(false);
  });
});

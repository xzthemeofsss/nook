import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  updateSet: vi.fn(),
  insertValues: vi.fn(),
  selectWhere: vi.fn(),
  execute: vi.fn(),
  publishEvent: vi.fn(),
  getProjectSubtaskParentProjects: vi.fn(),
}));

vi.mock("../../../apps/api/src/database", () => ({
  default: {
    query: { columnTable: { findFirst: mocks.findFirst } },
    update: () => ({
      set: (values: unknown) => {
        mocks.updateSet(values);
        return {
          where: () => ({
            returning: async () => [
              {
                id: "col-1",
                projectId: "proj-1",
                name: (values as { name?: string }).name ?? "Existing",
                slug: "existing",
                position: 0,
                icon: null,
                color: null,
                isFinal: false,
              },
            ],
          }),
        };
      },
    }),
    transaction: (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        execute: mocks.execute,
        select: () => ({
          from: () => ({
            where: mocks.selectWhere,
          }),
        }),
        insert: () => ({
          values: (values: unknown) => {
            mocks.insertValues(values);
            return {
              returning: async () => [
                {
                  id: "col-new",
                  ...(values as Record<string, unknown>),
                },
              ],
            };
          },
        }),
      }),
  },
}));

vi.mock("../../../apps/api/src/events", () => ({
  publishEvent: mocks.publishEvent,
}));

vi.mock("../../../apps/api/src/task/get-subtask-parent-projects", () => ({
  getProjectSubtaskParentProjects: mocks.getProjectSubtaskParentProjects,
}));

import createColumn from "../../../apps/api/src/column/controllers/create-column";
import updateColumn from "../../../apps/api/src/column/controllers/update-column";

describe("column name validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.selectWhere.mockResolvedValue([]);
    mocks.findFirst.mockResolvedValue({
      id: "col-1",
      projectId: "proj-1",
      name: "Existing",
      slug: "existing",
      position: 0,
      icon: null,
      color: null,
      isFinal: false,
    });
  });

  it("trims whitespace when creating a column", async () => {
    const created = await createColumn({
      projectId: "proj-1",
      name: "  In Review  ",
      color: "#64748b",
    });

    expect(created).toMatchObject({
      name: "In Review",
      slug: "in-review",
      color: "#64748b",
    });
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "In Review",
        slug: "in-review",
      }),
    );
  });

  it("rejects empty or whitespace-only names when updating a column", async () => {
    for (const name of ["", "   ", "\t\n"]) {
      await expect(updateColumn("col-1", { name })).rejects.toMatchObject({
        status: 400,
        message: "Column name cannot be empty",
      });
    }

    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.updateSet).not.toHaveBeenCalled();
  });

  it("trims whitespace when updating a column name", async () => {
    const updated = await updateColumn("col-1", { name: "  QA Ready  " });

    expect(updated).toMatchObject({ name: "QA Ready" });
    expect(mocks.updateSet).toHaveBeenCalledWith({ name: "QA Ready" });
  });
});

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";
import { ColumnHeaderMenu } from "./column-header-menu";

const m = vi.hoisted(() => ({
  updateColumn: vi.fn(),
  deleteColumn: vi.fn(),
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/mutations/column/use-update-column", () => ({
  useUpdateColumn: () => ({ mutateAsync: m.updateColumn, isPending: false }),
}));
vi.mock("@/hooks/mutations/column/use-delete-column", () => ({
  useDeleteColumn: () => ({ mutateAsync: m.deleteColumn, isPending: false }),
}));

const baseColumn = {
  id: "to-do",
  columnId: "col-1",
  slug: "to-do",
  name: "To Do",
  icon: null,
  color: null,
  isFinal: false,
  tasks: [],
} as unknown as ProjectWithTasks["columns"][number] & { columnId: string };

describe("ColumnHeaderMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.updateColumn.mockResolvedValue({});
    m.deleteColumn.mockResolvedValue({});
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  });

  afterEach(cleanup);

  it("opens edit dialog and saves name, color, and done flag", async () => {
    render(<ColumnHeaderMenu projectId="p1" column={baseColumn} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.columnActionsAria",
      }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "settings:columnEditor.editColumn",
      }),
    );

    const dialog = await screen.findByRole("dialog");
    const nameInput = within(dialog).getByRole("textbox", {
      name: "settings:columnEditor.newColumnPlaceholder",
    });
    fireEvent.change(nameInput, { target: { value: "  Ready  " } });

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "settings:columnEditor.pickColorTitle",
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Ocean" }));

    fireEvent.click(
      within(dialog).getByRole("switch", {
        name: "settings:columnEditor.markAsDone",
      }),
    );

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "settings:columnEditor.saveColumn",
      }),
    );

    await waitFor(() =>
      expect(m.updateColumn).toHaveBeenCalledWith({
        id: "col-1",
        projectId: "p1",
        data: {
          name: "Ready",
          icon: null,
          color: "blue",
          isFinal: true,
        },
      }),
    );
  });

  it("respects move left/right boundaries and invokes onMoveColumn", async () => {
    const onMoveColumn = vi.fn();
    const { rerender } = render(
      <ColumnHeaderMenu
        projectId="p1"
        column={baseColumn}
        columnIndex={0}
        totalColumns={3}
        onMoveColumn={onMoveColumn}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.columnActionsAria",
      }),
    );
    const moveLeftFirst = await screen.findByRole("menuitem", {
      name: "settings:columnEditor.moveLeft",
    });
    const moveRightFirst = screen.getByRole("menuitem", {
      name: "settings:columnEditor.moveRight",
    });
    expect(moveLeftFirst).toHaveAttribute("aria-disabled", "true");
    expect(moveRightFirst).not.toHaveAttribute("aria-disabled", "true");

    fireEvent.click(moveRightFirst);
    expect(onMoveColumn).toHaveBeenCalledWith(0, 1);

    rerender(
      <ColumnHeaderMenu
        projectId="p1"
        column={baseColumn}
        columnIndex={2}
        totalColumns={3}
        onMoveColumn={onMoveColumn}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.columnActionsAria",
      }),
    );
    const moveLeftLast = await screen.findByRole("menuitem", {
      name: "settings:columnEditor.moveLeft",
    });
    const moveRightLast = screen.getByRole("menuitem", {
      name: "settings:columnEditor.moveRight",
    });
    expect(moveLeftLast).not.toHaveAttribute("aria-disabled", "true");
    expect(moveRightLast).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(moveLeftLast);
    expect(onMoveColumn).toHaveBeenCalledWith(2, 1);
  });

  it("triggers onManageColumns when clicked", async () => {
    const onManageColumns = vi.fn();
    render(
      <ColumnHeaderMenu
        projectId="p1"
        column={baseColumn}
        onManageColumns={onManageColumns}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.columnActionsAria",
      }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "settings:columnEditor.manageColumns",
      }),
    );
    expect(onManageColumns).toHaveBeenCalledOnce();
  });

  it("confirms deletion and shows an error toast when delete fails", async () => {
    m.deleteColumn.mockRejectedValue(
      new Error("Cannot delete column that contains tasks."),
    );
    render(<ColumnHeaderMenu projectId="p1" column={baseColumn} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.columnActionsAria",
      }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "settings:columnEditor.deleteConfirm",
      }),
    );

    const confirm = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(confirm).getByRole("button", {
        name: "settings:columnEditor.deleteConfirm",
      }),
    );

    await waitFor(() =>
      expect(m.deleteColumn).toHaveBeenCalledWith({
        id: "col-1",
        projectId: "p1",
      }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Cannot delete column that contains tasks.",
      ),
    );
  });
});

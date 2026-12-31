import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import type { ProjectWithTasks } from "@/types/project";
import Column from "./index";

const mocks = vi.hoisted(() => ({
  canCreate: vi.fn(() => true),
  isOver: vi.fn(() => false),
  background: vi.fn<() => string | null>(() => null),
}));

vi.mock("@dnd-kit/core", () => ({
  useDroppable: () => ({ setNodeRef: vi.fn(), isOver: mocks.isOver() }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canCreateTasks: mocks.canCreate }),
}));
vi.mock("@/store/background", () => ({
  useBackgroundStore: () => ({ background: mocks.background() }),
}));
vi.mock("@/components/shared/modals/create-task-modal", () => ({
  default: ({
    open,
    projectId,
    status,
    onClose,
  }: {
    open: boolean;
    projectId: string;
    status: string;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog" aria-label={`${projectId}:${status}`}>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    ) : null,
}));
vi.mock("./column-header", () => ({
  ColumnHeader: ({ onCreateTask }: { onCreateTask: () => void }) => (
    <button type="button" onClick={onCreateTask}>
      Plus
    </button>
  ),
}));
vi.mock("./column-dropzone", () => ({
  default: () => (
    <ContextMenu>
      <ContextMenuTrigger>Task card</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem>Task action</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  ),
}));

const column = {
  id: "in-progress",
  columnId: "column-1",
  slug: "in-progress",
  name: "In progress",
  icon: null,
  isFinal: false,
  tasks: [],
} satisfies ProjectWithTasks["columns"][number];

beforeEach(() => {
  mocks.canCreate.mockReturnValue(true);
  mocks.isOver.mockReturnValue(false);
  mocks.background.mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderColumn() {
  render(
    <Column
      projectId="project-1"
      workspaceId="workspace-1"
      column={column}
      archiveTasks={[]}
      activeTaskId={null}
    />,
  );
}

describe("column context menu", () => {
  it("opens the create dialog for the clicked column and preserves the plus button", async () => {
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "tasks:kanban.addTask" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "project-1:in-progress" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Plus" }));
    expect(
      screen.getByRole("dialog", { name: "project-1:in-progress" }),
    ).toBeVisible();
  });

  it("keeps the task context menu when right-clicking a task", async () => {
    renderColumn();
    fireEvent.contextMenu(screen.getByText("Task card"));
    expect(
      await screen.findByRole("menuitem", { name: "Task action" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("menuitem", { name: "tasks:kanban.addTask" }),
    ).not.toBeInTheDocument();
  });

  it("does not offer task creation without permission", () => {
    mocks.canCreate.mockReturnValue(false);
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    expect(
      screen.queryByRole("menuitem", { name: "tasks:kanban.addTask" }),
    ).not.toBeInTheDocument();
  });

  it("uses an inset focus-visible outline instead of the browser default outline when idle", () => {
    renderColumn();
    const region = screen.getByRole("region", { name: "In progress" });
    expect(region).toHaveClass(
      "outline-none",
      "focus-visible:outline-solid",
      "focus-visible:outline-1",
      "focus-visible:-outline-offset-1",
      "focus-visible:outline-board-card-focus",
    );
    expect(region).not.toHaveClass("outline-2", "ring-2");
  });

  it("uses an inset outline without conflicting outline-none when the dropzone is active", () => {
    mocks.isOver.mockReturnValue(true);
    renderColumn();
    const region = screen.getByRole("region", { name: "In progress" });
    expect(region).toHaveClass(
      "outline-solid",
      "outline-2",
      "-outline-offset-2",
      "outline-board-card-ring",
    );
    expect(region).not.toHaveClass("outline-none", "ring-2");
  });

  it("uses the primary inset outline without conflicting outline-none when active over a background image", () => {
    mocks.isOver.mockReturnValue(true);
    mocks.background.mockReturnValue("https://example.com/bg.jpg");
    renderColumn();
    const region = screen.getByRole("region", { name: "In progress" });
    expect(region).toHaveClass(
      "outline-solid",
      "outline-2",
      "-outline-offset-2",
      "outline-primary/60",
    );
    expect(region).not.toHaveClass("outline-none", "ring-2");
  });
});

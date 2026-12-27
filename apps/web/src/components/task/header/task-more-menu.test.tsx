import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { TaskMoreMenu } from "./task-more-menu";

const mocks = vi.hoisted(() => ({
  promoteSubtask: vi.fn(),
  canCreateProjects: vi.fn(),
  canUpdateTasks: vi.fn(),
  canDeleteTasks: vi.fn(),
  getTask: vi.fn(),
  getRelations: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/components/ui/menu", () => ({
  Menu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  MenuTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  MenuPopup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  MenuSeparator: () => <hr />,
  MenuShortcut: ({ children }: { children: ReactNode }) => (
    <span>{children}</span>
  ),
  MenuItem: ({
    children,
    onClick,
    disabled,
  }: {
    children: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("@/components/shortcuts/shortcut-keys", () => ({
  ShortcutKeys: () => null,
}));
vi.mock("@/components/shared/modals/convert-task-to-project-modal", () => ({
  default: ({
    task,
    workspaceId,
  }: {
    task: { id: string; title: string };
    workspaceId: string;
  }) => (
    <div data-testid="more-menu-convert-modal">
      {task.id}:{workspaceId}:{task.title}
    </div>
  ),
}));
vi.mock("@/hooks/mutations/task/use-promote-subtask", () => ({
  usePromoteSubtask: () => ({
    mutate: mocks.promoteSubtask,
    isPending: false,
  }),
}));
vi.mock("@/hooks/queries/task/use-get-task", () => ({
  default: () => mocks.getTask(),
}));
vi.mock("@/hooks/queries/task-relation/use-get-task-relations", () => ({
  default: () => mocks.getRelations(),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateProjects: mocks.canCreateProjects,
    canUpdateTasks: mocks.canUpdateTasks,
    canDeleteTasks: mocks.canDeleteTasks,
  }),
}));

const copyActions = {
  copyLink: vi.fn(),
  copyBranch: vi.fn(),
  copyId: vi.fn(),
  copyTitle: vi.fn(),
  copyMarkdown: vi.fn(),
};

const t3CodeActions = {
  activeAgentKind: "t3" as const,
  boundExternalSession: null,
  hasLinkedThread: false,
  hasBoundSession: false,
  linkedThread: null,
  primaryTarget: null,
  newThreadTarget: null,
  launchPrimary: vi.fn(),
  launchForAgent: vi.fn(),
  launchNewThread: vi.fn(),
  openInWeb: vi.fn(),
  copyPrompt: vi.fn(async () => true),
};

const deleteHandle = {
  open: vi.fn(),
} as never;

beforeEach(() => {
  mocks.canCreateProjects.mockReturnValue(true);
  mocks.canUpdateTasks.mockReturnValue(true);
  mocks.canDeleteTasks.mockReturnValue(true);
  mocks.getTask.mockReturnValue({
    data: {
      id: "task-1",
      title: "Build search",
      description: "Details",
      isSubtask: true,
    },
  });
  mocks.getRelations.mockReturnValue({ data: [] });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TaskMoreMenu", () => {
  it("shows promote and convert-to-project actions for a subtask", () => {
    render(
      <TaskMoreMenu
        taskId="task-1"
        workspaceId="ws-1"
        actions={copyActions}
        t3Code={t3CodeActions}
        deleteHandle={deleteHandle}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "tasks:actions.promoteToTask" }),
    );
    expect(mocks.promoteSubtask).toHaveBeenCalledWith({ taskId: "task-1" });

    fireEvent.click(
      screen.getByRole("button", { name: "tasks:actions.convertToProject" }),
    );
    expect(screen.getByTestId("more-menu-convert-modal")).toHaveTextContent(
      "task-1:ws-1:Build search",
    );
  });

  it("hides promote for non-subtasks and convert-to-project without project:create", () => {
    mocks.getTask.mockReturnValue({
      data: {
        id: "task-1",
        title: "Top-level task",
        description: null,
        isSubtask: false,
      },
    });
    mocks.canCreateProjects.mockReturnValue(false);

    render(
      <TaskMoreMenu
        taskId="task-1"
        workspaceId="ws-1"
        actions={copyActions}
        t3Code={t3CodeActions}
        deleteHandle={deleteHandle}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "tasks:actions.promoteToTask" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "tasks:actions.convertToProject" }),
    ).not.toBeInTheDocument();
  });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import TaskCardContextMenuContent from "./task-card-context-menu-content";

const duplicateTask = vi.fn();
const promoteSubtask = vi.fn();
const canCreateProjects = vi.fn(() => true);
const launchT3CodeTarget = vi.fn();
const boundT3CodeLinks = vi.fn(() => [] as Record<string, unknown>[]);
const t3CodeConnection = vi.fn(
  () => null as { environmentId: string | null } | null,
);
const canCreateTasks = vi.fn(() => true);
const canUpdateTasks = vi.fn(() => true);
const canUpdateLabels = vi.fn(() => true);
const getColumns = vi.fn();
const getQueryData = vi.fn();
vi.mock("@/components/shared/modals/create-task-modal", () => ({
  default: ({
    parentTaskId,
    parentTaskTitle,
    projectId,
  }: {
    parentTaskId?: string;
    parentTaskTitle?: string;
    projectId?: string;
  }) => (
    <div data-testid="create-subtask-modal">
      {parentTaskId}:{projectId}:{parentTaskTitle}
    </div>
  ),
}));
vi.mock("@/components/shared/modals/convert-task-to-project-modal", () => ({
  default: ({
    task,
    workspaceId,
  }: {
    task: { id: string; title: string };
    workspaceId: string;
  }) => (
    <div data-testid="convert-task-to-project-modal">
      {task.id}:{workspaceId}:{task.title}
    </div>
  ),
}));
vi.mock("@/hooks/mutations/task/use-duplicate-task", () => ({
  useDuplicateTask: () => ({ mutate: duplicateTask }),
}));
vi.mock("@/hooks/mutations/task/use-promote-subtask", () => ({
  usePromoteSubtask: () => ({ mutate: promoteSubtask }),
}));
vi.mock("@/lib/t3-code", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/t3-code")>();
  return {
    ...actual,
    launchT3CodeTarget: (
      ...args: Parameters<typeof actual.launchT3CodeTarget>
    ) => launchT3CodeTarget(...args),
  };
});

afterEach(() => {
  canCreateProjects.mockReturnValue(true);
  canCreateTasks.mockReturnValue(true);
  canUpdateTasks.mockReturnValue(true);
  canUpdateLabels.mockReturnValue(true);
  boundT3CodeLinks.mockReturnValue([]);
  t3CodeConnection.mockReturnValue(null);
  getColumns.mockReset();
  getQueryData.mockReset();
  cleanup();
  vi.clearAllMocks();
});

vi.mock("@/components/ui/context-menu", () => ({
  ContextMenuContent: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuItem: ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
  }): React.JSX.Element => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  ContextMenuSeparator: (): React.JSX.Element => <div />,
  ContextMenuSub: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuSubContent: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuSubTrigger: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuCheckboxItem: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
}));

vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: (projectId: string) =>
    getColumns(projectId) ?? {
      data:
        projectId === "project-2"
          ? [
              {
                slug: "child-only",
                name: "Child project status",
                isFinal: false,
              },
            ]
          : [
              {
                slug: "parent-only",
                name: "Parent project status",
                isFinal: false,
              },
            ],
    },
}));

vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({
    useGetActiveWorkspaceUsers: () => ({
      data: { members: [] },
    }),
  }),
);

vi.mock("@/hooks/queries/workspace-users/use-get-project-members", () => ({
  default: () => ({ data: [] }),
}));

vi.mock("@/hooks/queries/t3-code-integration/use-task-t3-code-links", () => ({
  useTaskT3CodeLinks: () => ({ data: boundT3CodeLinks() }),
}));

vi.mock("@/hooks/queries/t3-code-integration/use-t3-code-integration", () => ({
  useT3CodeIntegration: () => ({ data: t3CodeConnection() }),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => ({ getQueryData }),
}));

vi.mock("@/hooks/mutations/task/use-update-task", () => ({
  useUpdateTask: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-assignee", () => ({
  useUpdateTaskAssignee: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-description", () => ({
  useUpdateTaskDescription: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-due-date", () => ({
  useUpdateTaskDueDate: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-status", () => ({
  useUpdateTaskStatus: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-status-priority", () => ({
  useUpdateTaskPriority: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-title", () => ({
  useUpdateTaskTitle: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateProjects,
    canCreateTasks,
    canUpdateTasks,
    canDeleteTasks: () => true,
    canAssignTasks: () => true,
    canUpdateLabels,
  }),
}));

vi.mock("@/hooks/queries/task/use-cached-project", () => ({
  useCachedProject: () => ({ columns: [] }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { title?: string }) =>
      options?.title ? `${key}|${options.title}` : key,
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

const task = {
  id: "task-1",
  title: "Test task",
  number: 1,
  description: null,
  status: "to-do",
  priority: null,
  startDate: null,
  dueDate: null,
  position: 1,
  createdAt: "2026-08-05T00:00:00.000Z",
  userId: null,
  assigneeId: null,
  assigneeName: null,
  projectId: "project-1",
} as const satisfies Task;

const taskCardContext = {
  projectId: "project-1",
  worskpaceId: "workspace-1",
};

function renderTask(taskToRender: Task) {
  render(
    <TaskCardContextMenuContent
      task={taskToRender}
      taskCardContext={taskCardContext}
      onDeleteClick={vi.fn()}
    />,
  );
}

describe("TaskCardContextMenuContent", () => {
  it("opens the create dialog with this task as parent", () => {
    renderTask(task);
    fireEvent.click(
      screen.getByRole("button", { name: "tasks:subtasks.create" }),
    );
    expect(screen.getByTestId("create-subtask-modal")).toHaveTextContent(
      "task-1:project-1:Test task",
    );
  });

  it("uses the subtask project's columns for its status options", () => {
    renderTask({ ...task, projectId: "project-2" });

    expect(screen.getByText("Child project status")).toBeInTheDocument();
    expect(screen.queryByText("Parent project status")).not.toBeInTheDocument();
  });

  it("uses the task project's cached board columns while its workflow is unavailable", () => {
    getColumns.mockReturnValue({ data: undefined, isError: true });
    getQueryData.mockImplementation((key: unknown[]) =>
      key[0] === "tasks" && key[1] === "project-2"
        ? {
            columns: [
              { slug: "cached", name: "Cached status", isFinal: false },
            ],
          }
        : [],
    );
    renderTask({ ...task, projectId: "project-2" });
    expect(screen.getByText("Cached status")).toBeInTheDocument();
    expect(getQueryData).toHaveBeenCalledWith(["tasks", "project-2"]);
  });

  it.each([
    [false, "common:empty.loading"],
    [true, "common:modals.createTask.statusLoadError"],
  ])(
    "shows workflow loading or failure when no board is cached",
    (isError, label) => {
      getColumns.mockReturnValue({ data: undefined, isError });
      getQueryData.mockReturnValue(undefined);
      renderTask(task);
      expect(screen.getByText(label)).toBeInTheDocument();
    },
  );

  it.each(["create", "update"])(
    "hides subtask creation without %s permission",
    (permission) => {
      if (permission === "create") canCreateTasks.mockReturnValue(false);
      else canUpdateTasks.mockReturnValue(false);
      renderTask(task);
      expect(
        screen.queryByText("tasks:subtasks.create"),
      ).not.toBeInTheDocument();
    },
  );

  it("hides Archive for tasks that are already archived", () => {
    renderTask({
      ...task,
      status: "archived",
    });

    expect(screen.queryByText("tasks:actions.archive")).not.toBeInTheDocument();
  });

  it("shows Archive for active tasks and omits Mark as planned", () => {
    renderTask(task);

    expect(screen.getByText("tasks:actions.archive")).toBeInTheDocument();
    expect(
      screen.queryByText("tasks:actions.markAsPlanned"),
    ).not.toBeInTheDocument();
  });

  it("only offers labels when the user can update them", () => {
    canUpdateLabels.mockReturnValue(false);
    renderTask(task);
    expect(
      screen.queryByText("tasks:properties.labels"),
    ).not.toBeInTheDocument();
  });

  it("shows Convert to task only for subtasks and triggers promoteSubtask", () => {
    renderTask(task);
    expect(
      screen.queryByText("tasks:actions.promoteToTask"),
    ).not.toBeInTheDocument();
    cleanup();

    renderTask({ ...task, isSubtask: true });
    fireEvent.click(
      screen.getByRole("button", { name: "tasks:actions.promoteToTask" }),
    );
    expect(promoteSubtask).toHaveBeenCalledWith({ taskId: task.id });
  });

  it("opens ConvertTaskToProjectModal when project creation and task update are allowed", () => {
    renderTask(task);
    fireEvent.click(
      screen.getByRole("button", { name: "tasks:actions.convertToProject" }),
    );
    expect(
      screen.getByTestId("convert-task-to-project-modal"),
    ).toHaveTextContent("task-1:workspace-1:Test task");
  });

  it("hides Convert to project without project:create permission", () => {
    canCreateProjects.mockReturnValue(false);
    renderTask(task);
    expect(
      screen.queryByText("tasks:actions.convertToProject"),
    ).not.toBeInTheDocument();
  });
});

it("duplicates using the localized title suffix", () => {
  renderTask(task);
  fireEvent.click(
    screen.getByRole("button", { name: "tasks:actions.duplicate" }),
  );
  expect(duplicateTask).toHaveBeenCalledWith({
    taskId: task.id,
    title: `tasks:duplicate.titleSuffix|${task.title}`,
  });
});
it("hides duplication without task-create permission", () => {
  canCreateTasks.mockReturnValue(false);
  renderTask(task);
  expect(screen.queryByText("tasks:actions.duplicate")).toBeNull();
});

it("launches a new T3 Code thread with task context from the context menu", () => {
  launchT3CodeTarget.mockImplementation((target, mode = "desktop") => ({
    ok: true,
    target,
    mode,
    url: target.desktopUrl,
  }));
  getQueryData.mockImplementation((key: unknown[]) =>
    key[0] === "projects"
      ? [{ id: "project-1", slug: "NOK", name: "Nook" }]
      : undefined,
  );
  renderTask({ ...task, number: 8, title: "Ship T3 Code button" });

  fireEvent.click(screen.getByRole("button", { name: "tasks:t3Code.run" }));

  expect(launchT3CodeTarget).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "new",
      prompt: expect.stringContaining("- 任务：NOK-8 - Ship T3 Code button"),
    }),
    "desktop",
  );
  const target = launchT3CodeTarget.mock.calls[0]?.[0];
  expect(target.prompt).toContain("执行要求：");
});

it("jumps directly to a bound T3 Code session from NOK-10 in the context menu", () => {
  launchT3CodeTarget.mockImplementation((target, mode = "desktop") => ({
    ok: true,
    target,
    mode,
    url: target.desktopUrl,
  }));
  boundT3CodeLinks.mockReturnValue([
    {
      id: "bound-1",
      t3ThreadId: "th-bound-ctx",
      environmentId: null,
      t3ThreadUrl: "t3-thread://th-bound-ctx",
      t3Status: "running",
    },
  ]);
  t3CodeConnection.mockReturnValue({ environmentId: "env-proj-1" });

  renderTask(task);

  fireEvent.click(
    screen.getByRole("button", { name: "tasks:t3Code.openThread" }),
  );
  expect(launchT3CodeTarget).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "thread",
      desktopUrl: "t3code://threads/env-proj-1/th-bound-ctx",
    }),
    "desktop",
  );
});

it("opens a linked T3 Code thread and offers starting a new thread from the context menu", () => {
  launchT3CodeTarget.mockImplementation((target, mode = "desktop") => ({
    ok: true,
    target,
    mode,
    url: target.desktopUrl,
  }));
  renderTask({
    ...task,
    externalLinks: [
      {
        id: "t3-1",
        taskId: "task-1",
        integrationId: null,
        resourceType: "url",
        externalId: "https://app.t3.codes/threads/env-1/th-7",
        url: "https://app.t3.codes/threads/env-1/th-7",
        title: "Existing thread",
        metadata: null,
      },
    ],
  });

  fireEvent.click(
    screen.getByRole("button", { name: "tasks:t3Code.openThread" }),
  );
  expect(launchT3CodeTarget).toHaveBeenLastCalledWith(
    expect.objectContaining({
      kind: "thread",
      desktopUrl: "t3code://threads/env-1/th-7",
    }),
    "desktop",
  );

  fireEvent.click(
    screen.getByRole("button", { name: "tasks:t3Code.newThread" }),
  );
  expect(launchT3CodeTarget).toHaveBeenLastCalledWith(
    expect.objectContaining({ kind: "new" }),
    "desktop",
  );
});

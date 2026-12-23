import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { ExternalLink } from "@/types/external-link";
import { TaskHeaderActions } from "./task-header-actions";

const mocks = vi.hoisted(() => ({
  task: {
    id: "task-1",
    title: "Launch task in T3 Code",
    number: 8,
    description: "Add a direct entry point to execute tasks in T3 Code.",
    status: "in-progress",
    priority: "high",
    startDate: null,
    dueDate: null,
    position: 1,
    createdAt: "2026-12-23T00:00:00.000Z",
    userId: null,
    assigneeId: null,
    assigneeName: null,
    projectId: "project-1",
  },
  project: { id: "project-1", name: "Nook", slug: "NOK" },
  workspace: { id: "workspace-1", slug: "neight" },
  externalLinks: [] as ExternalLink[],
  github: { repositoryOwner: "neight", repositoryName: "nook" } as {
    repositoryOwner: string;
    repositoryName: string;
  } | null,
  launchT3CodeTarget: vi.fn(),
  toastMessage: vi.fn(),
  toastWarning: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    children,
    render: renderProp,
  }: {
    children?: React.ReactNode;
    render?: React.ReactElement<{ children?: React.ReactNode }>;
  }) =>
    renderProp ? (
      <renderProp.type {...renderProp.props}>{children}</renderProp.type>
    ) : (
      <>{children}</>
    ),
  TooltipContent: () => null,
}));

vi.mock("@/components/ui/menu", () => ({
  Menu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  MenuTrigger: ({
    children,
    render: renderProp,
  }: {
    children?: React.ReactNode;
    render?: React.ReactElement<{ children?: React.ReactNode }>;
  }) =>
    renderProp ? (
      <renderProp.type {...renderProp.props}>{children}</renderProp.type>
    ) : (
      <button type="button">{children}</button>
    ),
  MenuPopup: ({ children }: { children: React.ReactNode }) => (
    <div role="menu">{children}</div>
  ),
  MenuItem: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" role="menuitem" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
  MenuSeparator: () => <hr />,
  MenuShortcut: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));

vi.mock("@/components/shortcuts/shortcut-keys", () => ({
  ShortcutKeys: () => null,
}));

vi.mock("@/components/shared/modals/convert-task-to-project-modal", () => ({
  default: () => null,
}));

vi.mock("@/hooks/mutations/task/use-promote-subtask", () => ({
  usePromoteSubtask: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/queries/task-relation/use-get-task-relations", () => ({
  default: () => ({ data: [] }),
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateProjects: () => false,
    canUpdateTasks: () => true,
    canDeleteTasks: () => true,
  }),
}));

vi.mock("@/hooks/queries/task/use-get-task", () => ({
  default: () => ({ data: mocks.task }),
}));

vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: mocks.project }),
}));

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({ data: [mocks.project] }),
}));

vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: mocks.workspace }),
}));

vi.mock("@/hooks/queries/external-link/use-external-links", () => ({
  default: () => ({ data: mocks.externalLinks }),
}));

vi.mock(
  "@/hooks/queries/github-integration/use-get-github-integration",
  () => ({
    default: () => ({ data: mocks.github }),
  }),
);

vi.mock("@/hooks/queries/gitea-integration/use-get-gitea-integration", () => ({
  default: () => ({ data: null }),
}));

vi.mock(
  "@/hooks/queries/gitlab-integration/use-get-gitlab-integration",
  () => ({
    default: () => ({ data: null }),
  }),
);

vi.mock("@/lib/t3-code", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/t3-code")>();
  return {
    ...actual,
    launchT3CodeTarget: (
      ...args: Parameters<typeof actual.launchT3CodeTarget>
    ) => mocks.launchT3CodeTarget(...args),
  };
});

vi.mock("@/lib/toast", () => ({
  toast: {
    message: (...args: unknown[]) => mocks.toastMessage(...args),
    warning: (...args: unknown[]) => mocks.toastWarning(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}));

const writeText = vi.fn();

beforeEach(() => {
  mocks.externalLinks = [];
  mocks.github = { repositoryOwner: "neight", repositoryName: "nook" };
  mocks.launchT3CodeTarget.mockImplementation((target, mode = "desktop") => ({
    ok: true,
    target,
    mode,
    url: mode === "web" ? target.webUrl : target.desktopUrl,
  }));
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const deleteHandle = {
  open: vi.fn(),
} as unknown as Parameters<typeof TaskHeaderActions>[0]["deleteHandle"];

describe("TaskHeaderActions T3 Code entry", () => {
  it("launches a new T3 Code thread with task context and repo from the header button", () => {
    render(
      <TaskHeaderActions
        taskId="task-1"
        projectId="project-1"
        workspaceId="workspace-1"
        deleteHandle={deleteHandle}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "tasks:t3Code.run" }));

    expect(mocks.launchT3CodeTarget).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "new",
        repository: "neight/nook",
      }),
      "desktop",
    );
    const target = mocks.launchT3CodeTarget.mock.calls[0]?.[0];
    expect(target.prompt).toContain("Task: NOK-8 - Launch task in T3 Code");
    expect(target.prompt).toContain("Add a direct entry point");
    expect(mocks.toastMessage).toHaveBeenCalledWith(
      "tasks:t3Code.opening",
      expect.objectContaining({
        action: expect.objectContaining({
          label: "tasks:t3Code.fallbackCopyPrompt",
        }),
      }),
    );
  });

  it("opens a linked T3 Code thread and still offers starting a new thread in the menu", () => {
    mocks.externalLinks = [
      {
        id: "link-t3",
        taskId: "task-1",
        integrationId: null,
        resourceType: "url",
        externalId: "t3code://threads/env-local/thread-9",
        url: "t3code://threads/env-local/thread-9",
        title: "NOK-8 session",
        metadata: null,
      },
    ];

    render(
      <TaskHeaderActions
        taskId="task-1"
        projectId="project-1"
        workspaceId="workspace-1"
        deleteHandle={deleteHandle}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "tasks:t3Code.openThread" }),
    );
    expect(mocks.launchT3CodeTarget).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: "thread",
        desktopUrl: "t3code://threads/env-local/thread-9",
      }),
      "desktop",
    );

    fireEvent.click(
      screen.getByRole("menuitem", { name: "tasks:t3Code.newThread" }),
    );
    expect(mocks.launchT3CodeTarget).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "new" }),
      "desktop",
    );
  });

  it("supports T3 Code Web fallback and copying the execution prompt", async () => {
    render(
      <TaskHeaderActions
        taskId="task-1"
        projectId="project-1"
        workspaceId="workspace-1"
        deleteHandle={deleteHandle}
      />,
    );

    fireEvent.click(
      screen.getByRole("menuitem", { name: "tasks:t3Code.openWeb" }),
    );
    expect(mocks.launchT3CodeTarget).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "new" }),
      "web",
    );

    fireEvent.click(
      screen.getByRole("menuitem", { name: "tasks:t3Code.copyPrompt" }),
    );
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining("Task: NOK-8 - Launch task in T3 Code"),
      ),
    );
    expect(mocks.toastMessage).toHaveBeenCalledWith(
      "tasks:t3Code.promptCopied",
      expect.anything(),
    );
  });

  it("falls back to copying the prompt when launching T3 Code fails", async () => {
    mocks.launchT3CodeTarget.mockImplementation((target) => ({
      ok: false,
      reason: "launch-failed",
      target,
    }));

    render(
      <TaskHeaderActions
        taskId="task-1"
        projectId="project-1"
        workspaceId="workspace-1"
        deleteHandle={deleteHandle}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "tasks:t3Code.run" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(mocks.toastWarning).toHaveBeenCalledWith(
      "tasks:t3Code.launchFailed",
      expect.anything(),
    );
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type Task from "@/types/task";
import { TaskT3CodeButton } from "./t3-code-button";

const mocks = vi.hoisted(() => ({
  getTaskT3CodeLinks: vi.fn(),
  getT3CodeConnection: vi.fn(),
  getTask: vi.fn(),
  launchT3CodeTarget: vi.fn(),
  toastMessage: vi.fn(),
  toastWarning: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "workspace-1", slug: "neight" } }),
}));

vi.mock("@/fetchers/t3-code-integration/task-links", () => ({
  getTaskT3CodeLinks: (taskId: string) => mocks.getTaskT3CodeLinks(taskId),
}));

vi.mock("@/fetchers/t3-code-integration/connection", () => ({
  getT3CodeConnection: (projectId: string) =>
    mocks.getT3CodeConnection(projectId),
}));

vi.mock("@/fetchers/task/get-task", () => ({
  default: (taskId: string) => mocks.getTask(taskId),
}));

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

const baseTask: Task = {
  id: "task-9",
  title: "创建 Agent 角色",
  number: 9,
  description: "支持在工作区中创建和管理 Agent 角色。",
  status: "to-do",
  priority: "medium",
  startDate: null,
  dueDate: null,
  position: 1,
  createdAt: "2026-12-23T00:00:00.000Z",
  userId: null,
  assigneeId: null,
  assigneeName: null,
  projectId: "project-1",
};

function renderWithClient(ui: ReactNode, client?: QueryClient) {
  const queryClient =
    client ??
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  mocks.getTaskT3CodeLinks.mockResolvedValue([]);
  mocks.getT3CodeConnection.mockResolvedValue(null);
  mocks.getTask.mockResolvedValue(baseTask);
  mocks.launchT3CodeTarget.mockImplementation((target, mode = "desktop") => ({
    ok: true,
    target,
    mode,
    url: target.desktopUrl,
  }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TaskT3CodeButton", () => {
  it("makes zero network requests on mount", () => {
    renderWithClient(
      <TaskT3CodeButton
        task={baseTask}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
    );

    expect(
      screen.getByRole("button", { name: "tasks:t3Code.run" }),
    ).toBeInTheDocument();
    expect(mocks.getTaskT3CodeLinks).not.toHaveBeenCalled();
    expect(mocks.getT3CodeConnection).not.toHaveBeenCalled();
  });

  it("stops card click propagation and creates a new session with fixed prompt when unbound", async () => {
    const onCardClick = vi.fn();
    renderWithClient(
      <div
        role="button"
        tabIndex={0}
        onClick={onCardClick}
        onKeyDown={() => {}}
      >
        <TaskT3CodeButton
          task={baseTask}
          workspaceId="workspace-1"
          projectSlug="NOK"
        />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "tasks:t3Code.run" }));

    expect(onCardClick).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mocks.launchT3CodeTarget).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "new",
          prompt: expect.stringContaining("- 任务：NOK-9 - 创建 Agent 角色"),
        }),
        "desktop",
      ),
    );
    const target = mocks.launchT3CodeTarget.mock.calls[0]?.[0];
    expect(target.prompt).toContain("执行要求：");
  });

  it("jumps directly to a bound T3 Code session when the task has one", async () => {
    mocks.getTaskT3CodeLinks.mockResolvedValue([
      {
        id: "link-1",
        t3ThreadId: "th-nok-9",
        environmentId: null,
        t3ThreadUrl: "t3-thread://th-nok-9",
        t3Status: "running",
      },
    ]);
    mocks.getT3CodeConnection.mockResolvedValue({
      environmentId: "env-mac",
    });

    renderWithClient(
      <TaskT3CodeButton
        task={baseTask}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "tasks:t3Code.run" }));

    await waitFor(() =>
      expect(mocks.launchT3CodeTarget).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "thread",
          desktopUrl: "t3code://threads/env-mac/th-nok-9",
        }),
        "desktop",
      ),
    );
    expect(mocks.toastMessage).toHaveBeenCalledWith(
      "tasks:t3Code.openingThread",
      expect.anything(),
    );
  });

  it("renders borderless run text when unbound and switches to session link when bound", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { rerender } = renderWithClient(
      <TaskT3CodeButton
        task={baseTask}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
      queryClient,
    );

    const unboundButton = screen.getByRole("button", {
      name: "tasks:t3Code.run",
    });
    expect(unboundButton).toHaveAttribute("data-t3-bound", "false");
    expect(unboundButton).toHaveTextContent("tasks:t3Code.cardRunPrefix");

    queryClient.setQueryData(
      ["t3-code-task-links", baseTask.id],
      [
        {
          id: "link-1",
          taskId: baseTask.id,
          projectId: baseTask.projectId,
          integrationId: null,
          t3ProjectId: null,
          environmentId: "env-mac",
          t3ThreadId: "th-1",
          t3ThreadTitle: "Linked session",
          t3ThreadUrl: "t3code://threads/env-mac/th-1",
          t3Status: "running",
          statusSummary: null,
          latestRunId: null,
          nookAgentId: null,
          nookAgentName: null,
          providerInstanceId: null,
          model: null,
          runtimeMode: null,
          interactionMode: null,
          lastSyncedAt: null,
          lastMappedColumnSlug: null,
          createdAt: "2026-12-23T00:00:00.000Z",
          updatedAt: "2026-12-23T00:01:00.000Z",
        },
      ],
    );

    rerender(
      <QueryClientProvider client={queryClient}>
        <TaskT3CodeButton
          task={baseTask}
          workspaceId="workspace-1"
          projectSlug="NOK"
        />
      </QueryClientProvider>,
    );

    const boundButton = screen.getByRole("button", {
      name: "tasks:t3Code.openThread",
    });
    expect(boundButton).toHaveAttribute("data-t3-bound", "true");
    expect(boundButton).toHaveAttribute("data-t3-status", "running");
    expect(boundButton).toHaveTextContent(
      "settings:t3CodeIntegration.statuses.running",
    );
  });

  it("renders bound state and live status immediately from board task.t3CodeLinks without mount requests", () => {
    renderWithClient(
      <TaskT3CodeButton
        task={{
          ...baseTask,
          t3CodeLinks: [
            {
              id: "link-board-1",
              t3ThreadId: "th-board-1",
              environmentId: "env-mac",
              machineName: "zepplin",
              t3ThreadUrl: "t3code://threads/env-mac/th-board-1",
              t3ThreadTitle: "Board session",
              t3Status: "completed",
              statusSummary: "Tests green, awaiting review",
              updatedAt: "2026-12-23T00:01:00.000Z",
            },
          ],
        }}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
    );

    const button = screen.getByRole("button", {
      name: "tasks:t3Code.openThread",
    });
    expect(button).toHaveAttribute("data-t3-bound", "true");
    expect(button).toHaveAttribute("data-t3-status", "completed");
    expect(button).toHaveTextContent(
      "settings:t3CodeIntegration.statuses.completed",
    );
    expect(button).toHaveAttribute(
      "title",
      "tasks:t3Code.openThread · settings:t3CodeIntegration.statuses.completed · zepplin\nTests green, awaiting review",
    );
    expect(mocks.getTaskT3CodeLinks).not.toHaveBeenCalled();
  });

  it("surfaces waiting status and parallel thread count when multiple T3 threads are bound", () => {
    renderWithClient(
      <TaskT3CodeButton
        task={{
          ...baseTask,
          t3CodeLinks: [
            {
              id: "link-running",
              t3ThreadId: "th-run",
              environmentId: "env-mac",
              t3ThreadUrl: "t3code://threads/env-mac/th-run",
              t3ThreadTitle: "Branch 1",
              t3Status: "running",
              updatedAt: "2026-12-23T00:02:00.000Z",
            },
            {
              id: "link-waiting",
              t3ThreadId: "th-wait",
              environmentId: "env-mac",
              t3ThreadUrl: "t3code://threads/env-mac/th-wait",
              t3ThreadTitle: "Branch 2",
              t3Status: "waiting",
              statusSummary: "Need confirmation on schema",
              updatedAt: "2026-12-23T00:01:00.000Z",
            },
          ],
        }}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
    );

    const button = screen.getByRole("button", {
      name: "tasks:t3Code.openThread",
    });
    expect(button).toHaveAttribute("data-t3-status", "waiting");
    expect(button).toHaveTextContent(
      "settings:t3CodeIntegration.statuses.waiting",
    );
    expect(button).toHaveTextContent("×2");
    expect(button.className).toContain("bg-amber-500/12");
  });

  it("falls back to generic session label when bound only via raw external T3 link", () => {
    renderWithClient(
      <TaskT3CodeButton
        task={{
          ...baseTask,
          externalLinks: [
            {
              id: "ext-t3-1",
              taskId: baseTask.id,
              integrationId: null,
              resourceType: "t3_thread",
              externalId: "th-ext-1",
              url: "t3code://threads/env-mac/th-ext-1",
              title: "External thread",
              metadata: null,
            },
          ],
        }}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
    );

    const button = screen.getByRole("button", {
      name: "tasks:t3Code.openThread",
    });
    expect(button).toHaveAttribute("data-t3-bound", "true");
    expect(button).not.toHaveAttribute("data-t3-status");
    expect(button).toHaveTextContent("tasks:t3Code.cardSession");
  });

  it("scopes unbound hover reveal to card/row groups rather than bare column group", () => {
    renderWithClient(
      <TaskT3CodeButton
        task={baseTask}
        workspaceId="workspace-1"
        projectSlug="NOK"
      />,
    );

    const button = screen.getByRole("button", { name: "tasks:t3Code.run" });
    expect(button.className).toContain("group-hover/card:opacity-100");
    expect(button.className).toContain("group-hover/row:opacity-100");
    expect(button.className).not.toContain(" group-hover:opacity-100");
    expect(button.className).not.toContain("group-focus-within:");
  });

  it("adapts entry label and copies a CLI command when assigned to a codex or pi agent", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    renderWithClient(
      <TaskT3CodeButton
        task={{ ...baseTask, assigneeAgentKind: "codex" }}
        workspaceId="workspace-1"
        projectSlug="NOK"
        assigneeAgentKind="codex"
      />,
    );

    const button = screen.getByRole("button", { name: "tasks:agentEntry.run" });
    expect(button).toHaveAttribute("data-agent-entry-kind", "codex");
    expect(button).toHaveTextContent("Codex");

    fireEvent.click(button);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).toMatch(/^codex '/);
  });

  it("opens bound non-T3 agent session links directly when present", () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);

    renderWithClient(
      <TaskT3CodeButton
        task={{
          ...baseTask,
          assigneeAgentKind: "pi",
          externalLinks: [
            {
              id: "ext-pi-1",
              taskId: baseTask.id,
              integrationId: null,
              resourceType: "pi_session",
              externalId: "pi-1",
              url: "com.earendil.pi-roam://session/1",
              title: "Pi Session",
              metadata: { agentKind: "pi" },
            },
          ],
        }}
        workspaceId="workspace-1"
        projectSlug="NOK"
        assigneeAgentKind="pi"
      />,
    );

    const button = screen.getByRole("button", {
      name: "tasks:agentEntry.openSession",
    });
    expect(button).toHaveAttribute("data-agent-entry-kind", "pi");
    expect(button).toHaveAttribute("data-t3-bound", "true");
    fireEvent.click(button);

    expect(openSpy).toHaveBeenCalledWith(
      "com.earendil.pi-roam://session/1",
      "_blank",
      "noopener,noreferrer",
    );
    openSpy.mockRestore();
  });
});

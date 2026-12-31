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
import { TaskAgentRunsSection } from "./task-agent-runs-section";

const mocks = vi.hoisted(() => ({
  canUpdateTasks: vi.fn(),
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
  deleteMutateAsync: vi.fn(),
  deleteExternalMutateAsync: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  projectConnection: {
    id: "int-1",
    projectId: "proj-1",
    t3ProjectId: "mcp:proj-nook",
    t3ProjectTitle: "Nook",
    workspaceRoot: "/Users/dev/nook",
    environmentId: "env-1",
    defaultAgent: null,
    agentMappings: [],
    statusMappings: { completed: "in-review" },
    autoSyncStatus: true,
    syncSecretConfigured: false,
    maskedSyncSecret: null,
    webhookUrl: "http://localhost:1337/api/t3-code-integration/webhook/int-1",
    isActive: true,
    createdAt: "2026-12-23T00:00:00.000Z",
    updatedAt: "2026-12-23T00:00:00.000Z",
  },
  links: [
    {
      id: "link-1",
      taskId: "task-1",
      projectId: "proj-1",
      integrationId: "int-1",
      t3ProjectId: "mcp:proj-nook",
      environmentId: "env-1",
      machineName: "zepplin",
      t3ThreadId: "mcp:launch:abc",
      t3ThreadTitle: "NOK-10 Linkage",
      t3ThreadUrl: "t3-thread://v2/env-1/mcp:launch:abc",
      t3Status: "running" as const,
      statusSummary: "Implementing API routes",
      latestRunId: null,
      nookAgentId: "coder",
      nookAgentName: "Coder Agent",
      providerInstanceId: "antigravity",
      model: "gemini-4-neon",
      runtimeMode: "full-access" as const,
      interactionMode: "default" as const,
      lastSyncedAt: "2026-12-23T00:00:00.000Z",
      lastMappedColumnSlug: "in-progress",
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
    },
  ],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canUpdateTasks: mocks.canUpdateTasks,
  }),
}));

vi.mock("@/hooks/queries/t3-code-integration/use-t3-code-integration", () => ({
  useT3CodeIntegration: () => ({ data: mocks.projectConnection }),
}));

vi.mock("@/hooks/queries/t3-code-integration/use-task-t3-code-links", () => ({
  useTaskT3CodeLinks: () => ({
    data: mocks.links,
    isLoading: false,
    createLink: { mutateAsync: mocks.createMutateAsync, isPending: false },
    updateLink: { mutateAsync: mocks.updateMutateAsync, isPending: false },
    deleteLink: { mutateAsync: mocks.deleteMutateAsync, isPending: false },
  }),
}));

vi.mock("@/hooks/mutations/external-link/use-delete-external-link", () => ({
  default: () => ({
    mutateAsync: mocks.deleteExternalMutateAsync,
    isPending: false,
  }),
}));

vi.mock("@/lib/toast", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

beforeEach(() => {
  mocks.canUpdateTasks.mockReturnValue(true);
  mocks.updateMutateAsync.mockResolvedValue({
    link: { ...mocks.links[0], t3Status: "completed" },
    taskStatusSyncedTo: "in-review",
    taskAssigneeSyncedTo: null,
  });
  mocks.deleteMutateAsync.mockResolvedValue({ id: "link-1" });
  mocks.deleteExternalMutateAsync.mockResolvedValue({ id: "ext-1" });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("TaskAgentRunsSection", () => {
  it("renders T3 and non-T3 agent runs together under a generic Agent runs header", async () => {
    const externalLinks = [
      {
        id: "ext-1",
        taskId: "task-1",
        integrationId: null,
        resourceType: "codex_session",
        externalId: "c-1",
        url: "codex://sessions/1",
        title: "Codex verification pass",
        metadata: { machineName: "odo" },
      },
    ] as unknown as ExternalLink[];

    render(
      <TaskAgentRunsSection
        taskId="task-1"
        projectId="proj-1"
        externalLinks={externalLinks}
      />,
    );

    expect(
      screen.getByRole("button", { name: "tasks:agentRuns.title" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /NOK-10 Linkage/ }),
    ).toHaveAttribute("href", "t3-thread://v2/env-1/mcp:launch:abc");
    expect(
      screen.getByRole("link", { name: /Codex verification pass/ }),
    ).toHaveAttribute("href", "codex://sessions/1");

    const statusSelect = screen.getByRole("combobox");
    fireEvent.change(statusSelect, { target: { value: "completed" } });

    await waitFor(() =>
      expect(mocks.updateMutateAsync).toHaveBeenCalledWith({
        linkId: "link-1",
        data: { t3Status: "completed", syncTaskStatus: true },
      }),
    );

    const unlinkButtons = screen.getAllByRole("button", {
      name: "tasks:agentRuns.unlink",
    });
    fireEvent.click(unlinkButtons[1]!);
    await waitFor(() =>
      expect(mocks.deleteExternalMutateAsync).toHaveBeenCalledWith({
        id: "ext-1",
        taskId: "task-1",
      }),
    );
  });
});

import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { PropsWithChildren } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { toast } from "@/lib/toast";
import queryClient from "@/query-client";
import CreateAgentModal from "./create-agent-modal";

const { createWorkspaceAgent, createWorkspaceAgentApiKey } = vi.hoisted(() => ({
  createWorkspaceAgent: vi.fn(),
  createWorkspaceAgentApiKey: vi.fn(),
}));

vi.mock("@/fetchers/workspace/create-workspace-agent", () => ({
  default: createWorkspaceAgent,
}));

vi.mock("@/fetchers/workspace/create-workspace-agent-api-key", () => ({
  default: createWorkspaceAgentApiKey,
}));

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateMembers: () => true,
    canUpdateMembers: () => true,
  }),
}));

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({
    data: [
      { id: "project-a", name: "Alpha" },
      { id: "project-b", name: "Beta" },
    ],
    isLoading: false,
  }),
}));

vi.mock("@/hooks/queries/workspace-users/use-get-my-project-access", () => ({
  default: () => ({
    isPending: false,
    isError: false,
    data: { projectAccess: "all", projectIds: [] as string[] },
  }),
}));

vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function wrapper({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  createWorkspaceAgent.mockResolvedValue({
    id: "agent-1",
    name: "odo t3 code",
    email: "agent-agent-1@agent.kaneo.invalid",
    image: null,
    role: "agent",
  });
  createWorkspaceAgentApiKey.mockResolvedValue({
    id: "key-1",
    name: "odo t3 code",
    start: "kaneo_",
    key: "kaneo_secret_token_once",
    enabled: true,
    createdAt: "2026-09-01T00:00:00.000Z",
    expiresAt: null,
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
});

describe("CreateAgentModal", () => {
  it("creates an agent and immediately reveals its generated API key", async () => {
    const onClose = vi.fn();
    render(
      <CreateAgentModal workspaceId="workspace-1" open onClose={onClose} />,
      { wrapper },
    );

    fireEvent.change(
      await screen.findByPlaceholderText(
        "team:createAgentModal.namePlaceholder",
      ),
      { target: { value: "odo t3 code" } },
    );

    fireEvent.click(
      screen.getByRole("button", { name: "team:createAgentModal.submit" }),
    );

    await waitFor(() =>
      expect(createWorkspaceAgent).toHaveBeenCalledWith({
        workspaceId: "workspace-1",
        name: "odo t3 code",
        projectAccess: "all",
        projectIds: [],
      }),
    );

    await waitFor(() =>
      expect(createWorkspaceAgentApiKey).toHaveBeenCalledWith({
        workspaceId: "workspace-1",
        userId: "agent-1",
        name: "odo t3 code",
      }),
    );

    expect(await screen.findByText("kaneo_secret_token_once")).toBeVisible();
    expect(toast.success).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

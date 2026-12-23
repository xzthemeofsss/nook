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
import { parseT3ThreadInput } from "./t3-code-form-state";
import { T3CodeIntegrationSettings } from "./t3-code-integration-settings";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  disconnect: vi.fn(),
  refetch: vi.fn(),
  canManageSettings: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  connectionData: null as unknown,
  columns: [
    { id: "c1", name: "To Do", slug: "to-do", isFinal: false },
    { id: "c2", name: "In Progress", slug: "in-progress", isFinal: false },
    { id: "c3", name: "In Review", slug: "in-review", isFinal: false },
    { id: "c4", name: "Done", slug: "done", isFinal: true },
  ],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canManageSettings: mocks.canManageSettings,
  }),
}));

vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: () => ({ data: mocks.columns }),
}));

vi.mock("@/hooks/queries/t3-code-integration/use-t3-code-integration", () => ({
  useT3CodeIntegration: () => ({
    data: mocks.connectionData,
    isLoading: false,
    isError: false,
    isPending: false,
    save: mocks.save,
    disconnect: mocks.disconnect,
    refetch: mocks.refetch,
  }),
}));

vi.mock("@/lib/toast", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

beforeEach(() => {
  mocks.canManageSettings.mockReturnValue(true);
  mocks.connectionData = null;
  mocks.save.mockResolvedValue({});
  mocks.disconnect.mockResolvedValue({ success: true });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("T3CodeIntegrationSettings", () => {
  it("submits simplified project linkage, agent mapping, and default status rules", async () => {
    render(<T3CodeIntegrationSettings projectId="project-1" />);

    fireEvent.change(
      screen.getByLabelText("settings:t3CodeIntegration.t3ProjectTitle"),
      { target: { value: "nook" } },
    );
    fireEvent.change(
      screen.getByLabelText("settings:t3CodeIntegration.workspaceRoot"),
      { target: { value: "/Users/dev/nook" } },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:t3CodeIntegration.addAgent",
      }),
    );
    fireEvent.change(
      screen.getByLabelText("settings:t3CodeIntegration.nookAgentName"),
      { target: { value: "Coder Agent" } },
    );
    fireEvent.change(
      screen.getByLabelText("settings:t3CodeIntegration.model"),
      { target: { value: "gemini-4-neon" } },
    );
    fireEvent.change(
      screen.getByLabelText("settings:t3CodeIntegration.providerInstanceId"),
      { target: { value: "antigravity" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:t3CodeIntegration.addAgent",
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:t3CodeIntegration.applyDefaultMappings",
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:t3CodeIntegration.connect",
      }),
    );

    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({
          t3ProjectId: "nook",
          t3ProjectTitle: "nook",
          workspaceRoot: "/Users/dev/nook",
          autoSyncStatus: true,
          agentMappings: [
            {
              nookAgentId: "coder-agent",
              nookAgentName: "Coder Agent",
              providerInstanceId: "antigravity",
              model: "gemini-4-neon",
            },
          ],
          statusMappings: expect.objectContaining({
            running: "in-progress",
            completed: "in-review",
            settled: "done",
          }),
        }),
      ),
    );
  });

  it("parses pasted t3-thread:// URLs into threadId and environmentId", () => {
    expect(
      parseT3ThreadInput("t3-thread://v2/env-1/mcp:launch:abc123"),
    ).toEqual({
      t3ThreadId: "mcp:launch:abc123",
      t3ThreadUrl: "t3-thread://v2/env-1/mcp:launch:abc123",
      environmentId: "env-1",
    });

    expect(parseT3ThreadInput("mcp:launch:xyz")).toEqual({
      t3ThreadId: "mcp:launch:xyz",
    });
  });
});

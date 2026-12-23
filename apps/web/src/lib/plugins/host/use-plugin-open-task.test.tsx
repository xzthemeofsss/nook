import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PluginScopeContext } from "./plugin-scope-context";
import { usePluginOpenTask } from "./use-plugin-open-task";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  getTask: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/fetchers/task/get-task", () => ({
  default: (taskId: string) => mocks.getTask(taskId),
}));
vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError },
}));

function OpenTaskButton() {
  const openTask = usePluginOpenTask();
  return (
    <button type="button" onClick={() => openTask("task-9")}>
      Open task
    </button>
  );
}

function renderHarness() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PluginScopeContext.Provider
        value={{
          id: "gantt",
          version: "0.1.0",
          workspaceId: "ws-1",
          settings: {},
        }}
      >
        <OpenTaskButton />
      </PluginScopeContext.Provider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("usePluginOpenTask", () => {
  it("navigates directly to the task page", async () => {
    mocks.getTask.mockResolvedValue({ id: "task-9", projectId: "proj-3" });
    renderHarness();

    fireEvent.click(screen.getByRole("button", { name: "Open task" }));

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
        params: {
          workspaceId: "ws-1",
          projectId: "proj-3",
          taskId: "task-9",
        },
      }),
    );
  });

  it("shows a toast when the task lookup fails", async () => {
    mocks.getTask.mockRejectedValue(new Error("boom"));
    renderHarness();

    fireEvent.click(screen.getByRole("button", { name: "Open task" }));

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "common:plugins.openTaskFailed",
      ),
    );
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import CommandPalette from "./index";
import { useCreateTaskStore } from "./create-task-store";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  shortcuts: {} as Record<string, () => void>,
  workspace: { id: "workspace-1" } as { id: string } | undefined,
  projects: [] as { id: string; name: string; icon?: string | null }[],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: "/dashboard" }),
  useNavigate: () => m.navigate,
}));
vi.mock("@/lib/shortcuts/use-shortcut", () => ({
  useShortcut: (id: string, handler: () => void) => {
    m.shortcuts[id] = handler;
  },
}));
vi.mock("@/components/shortcuts/shortcut-keys", () => ({
  ShortcutKeys: () => null,
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: m.workspace }),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({ data: m.projects }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));
vi.mock("@/components/search-command-menu", () => ({ default: () => null }));
vi.mock("@/components/shared/modals/create-task-modal", () => ({
  default: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <button type="button" onClick={onClose}>
        Close composer
      </button>
    ) : null,
}));
vi.mock("@/components/shared/modals/create-workspace-modal", () => ({
  default: () => null,
}));
vi.mock("../shared/modals/create-project-modal", () => ({
  default: () => null,
}));

function openPalette() {
  render(<CommandPalette />);
  act(() => m.shortcuts.openCommandMenu());
}

describe("CommandPalette", () => {
  afterEach(() => {
    cleanup();
    useCreateTaskStore.setState({ open: false });
    m.navigate.mockReset();
    m.workspace = { id: "workspace-1" };
    m.projects = [];
  });

  it("shares one composer between the sidebar action and create shortcut", () => {
    render(<CommandPalette />);
    act(() => useCreateTaskStore.getState().setOpen(true));
    act(() => m.shortcuts.createTask());
    fireEvent.click(screen.getByRole("button", { name: "Close composer" }));
    expect(useCreateTaskStore.getState().open).toBe(false);
    act(() => m.shortcuts.createTask());
    expect(
      screen.getByRole("button", { name: "Close composer" }),
    ).toBeVisible();
  });

  it("opens the members page of the active workspace", async () => {
    openPalette();

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.members"),
    );

    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/members",
      params: { workspaceId: "workspace-1" },
    });
  });

  it("stays put without an active workspace", async () => {
    m.workspace = undefined;
    openPalette();

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.members"),
    );

    expect(m.navigate).not.toHaveBeenCalled();
  });

  it("lists workspace projects with their custom icons and navigates on click", async () => {
    m.projects = [{ id: "project-1", name: "Diary", icon: "📝" }];
    openPalette();

    expect(await screen.findByText("📝")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Diary"));

    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
      params: { workspaceId: "workspace-1", projectId: "project-1" },
    });
  });
});

import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { LinkIcon } from "lucide-react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { NavProjects } from "@/components/nav-projects";
import { SidebarProvider } from "@/components/ui/sidebar";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  invalidateQueries: vi.fn(),
  deleteProject: vi.fn(),
  reorderProjects: vi.fn(),
  canDeleteProjects: vi.fn(() => true),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  writeText: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: mocks.invalidateQueries,
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useParams: () => ({
    workspaceId: "ws-1",
    projectId: "proj-1",
  }),
}));

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "ws-1", name: "Acme" } }),
}));

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({
    data: [
      {
        id: "proj-1",
        name: "Alpha Project",
        icon: "Layout",
        statistics: { completionPercentage: 50 },
      },
    ],
  }),
}));

vi.mock("@/hooks/mutations/project/use-delete-project", () => ({
  default: () => ({ mutateAsync: mocks.deleteProject }),
}));

vi.mock("@/hooks/mutations/project/use-reorder-projects", () => ({
  default: () => mocks.reorderProjects,
}));

vi.mock("@/hooks/use-board-hover-prefetch", () => ({
  useBoardHoverPrefetch: () => () => ({}),
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateProjects: () => true,
    canDeleteProjects: () => mocks.canDeleteProjects(),
    canUpdateProjects: () => true,
  }),
}));

vi.mock("@/lib/toast", () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}));

vi.mock("./shared/modals/create-project-modal", () => ({
  default: () => null,
}));

function renderNavProjects() {
  return render(
    <SidebarProvider>
      <NavProjects />
    </SidebarProvider>,
  );
}

function openRowContextMenu() {
  const row = screen.getByText("Alpha Project");
  const event = createEvent.contextMenu(row);
  fireEvent(row, event);
  return event;
}

function openMoreMenu() {
  fireEvent.click(
    screen.getByRole("button", { name: "navigation:sidebar.more" }),
  );
}

describe("NavProjects row menus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canDeleteProjects.mockReturnValue(true);
    mocks.deleteProject.mockResolvedValue({});
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: mocks.writeText },
    });
  });

  afterEach(cleanup);

  it("opens the same menu items on right-click and intercepts the native context menu", async () => {
    renderNavProjects();

    openMoreMenu();
    const moreLabels = (await screen.findAllByRole("menuitem")).map(
      (item) => item.textContent,
    );

    cleanup();
    renderNavProjects();

    const event = openRowContextMenu();
    expect(event.defaultPrevented).toBe(true);

    const contextLabels = (await screen.findAllByRole("menuitem")).map(
      (item) => item.textContent,
    );

    expect(contextLabels).toEqual(moreLabels);
    expect(contextLabels).toEqual([
      "navigation:projectList.viewProject",
      "navigation:projectList.shareProject",
      "navigation:projectList.projectSettings",
      "navigation:projectList.deleteProject",
    ]);
  });

  it("omits delete from both right-click and three-dot menus without permission", async () => {
    mocks.canDeleteProjects.mockReturnValue(false);
    renderNavProjects();

    openMoreMenu();
    expect(
      await screen.findByRole("menuitem", {
        name: "navigation:projectList.viewProject",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("menuitem", {
        name: "navigation:projectList.deleteProject",
      }),
    ).toBeNull();

    cleanup();
    renderNavProjects();

    openRowContextMenu();
    expect(
      await screen.findByRole("menuitem", {
        name: "navigation:projectList.viewProject",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("menuitem", {
        name: "navigation:projectList.deleteProject",
      }),
    ).toBeNull();
  });

  it.each([
    ["right-click", openRowContextMenu],
    ["three-dot button", openMoreMenu],
  ])(
    "executes view, share, settings, and delete actions from %s",
    async (_source, openMenu) => {
      renderNavProjects();

      openMenu();
      fireEvent.click(
        await screen.findByRole("menuitem", {
          name: "navigation:projectList.viewProject",
        }),
      );
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
        params: {
          workspaceId: "ws-1",
          projectId: "proj-1",
        },
      });

      openMenu();
      fireEvent.click(
        await screen.findByRole("menuitem", {
          name: "navigation:projectList.shareProject",
        }),
      );
      expect(mocks.writeText).toHaveBeenCalledWith(
        `${window.location.origin}/dashboard/workspace/ws-1/project/proj-1`,
      );
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "navigation:projectList.linkCopied",
        { icon: LinkIcon },
      );

      openMenu();
      fireEvent.click(
        await screen.findByRole("menuitem", {
          name: "navigation:projectList.projectSettings",
        }),
      );
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/dashboard/settings/projects/$projectId/general",
        params: { projectId: "proj-1" },
      });

      openMenu();
      fireEvent.click(
        await screen.findByRole("menuitem", {
          name: "navigation:projectList.deleteProject",
        }),
      );
      const dialog = await screen.findByRole("alertdialog");
      expect(
        within(dialog).getByText("navigation:projectList.deleteConfirmTitle"),
      ).toBeVisible();

      fireEvent.click(
        within(dialog).getByRole("button", {
          name: "navigation:projectList.deleteProject",
        }),
      );
      await waitFor(() =>
        expect(mocks.deleteProject).toHaveBeenCalledWith({ id: "proj-1" }),
      );
    },
  );
});

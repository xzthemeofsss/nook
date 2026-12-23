import { cleanup, fireEvent, render } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import { GlobalShortcuts } from "./global-shortcuts";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  pathname: "/dashboard/workspace/ws-1",
  workspace: { id: "ws-1" } as { id: string } | undefined,
  projects: [{ id: "proj-1" }, { id: "proj-2" }] as { id: string }[],
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: mocks.pathname }),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: mocks.workspace }),
}));
vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({ data: mocks.projects }),
}));

const press = (key: string, code: string) =>
  fireEvent.keyDown(document.body, { key, code });

beforeEach(() => {
  mocks.pathname = "/dashboard/workspace/ws-1";
  mocks.workspace = { id: "ws-1" };
  mocks.projects = [{ id: "proj-1" }, { id: "proj-2" }];
});

afterEach(() => {
  cleanup();
  shortcutRegistry.reset();
  mocks.navigate.mockReset();
});

describe("GlobalShortcuts", () => {
  it("returns to the active project's board from a task detail route with g b", () => {
    mocks.pathname = "/dashboard/workspace/ws-1/project/proj-2/task/task-99";
    render(
      <ShortcutTestWrapper>
        <GlobalShortcuts />
      </ShortcutTestWrapper>,
    );

    press("g", "KeyG");
    press("b", "KeyB");

    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/ws-1/project/proj-2/board",
    });
  });

  it("falls back to the first project board when outside a project", () => {
    mocks.pathname = "/dashboard/workspace/ws-1/inbox";
    render(
      <ShortcutTestWrapper>
        <GlobalShortcuts />
      </ShortcutTestWrapper>,
    );

    press("g", "KeyG");
    press("b", "KeyB");

    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/ws-1/project/proj-1/board",
    });
  });

  it("falls back to the projects page when the workspace has no projects", () => {
    mocks.projects = [];
    render(
      <ShortcutTestWrapper>
        <GlobalShortcuts />
      </ShortcutTestWrapper>,
    );

    press("g", "KeyG");
    press("b", "KeyB");

    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/ws-1/projects",
    });
  });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import TaskLayout from "./task-layout";

const mocks = vi.hoisted(() => ({
  canGoBack: true,
  back: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useCanGoBack: () => mocks.canGoBack,
  useNavigate: () => mocks.navigate,
  useRouter: () => ({ history: { back: mocks.back } }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/components/common/header/task-crumb-select", () => ({
  default: () => null,
}));
vi.mock("@/components/common/layout", () => ({
  default: {
    Header: ({ children }: { children: ReactNode }) => (
      <header>{children}</header>
    ),
    Content: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  },
}));
vi.mock("@/components/shortcuts/shortcut-keys", () => ({
  ShortcutKeys: () => null,
}));
vi.mock("@/components/ui/sidebar", () => ({
  SidebarTrigger: () => <button type="button">sidebar</button>,
}));
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
  TooltipProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: { id: "p1", name: "Nook", slug: "NOK" } }),
}));
vi.mock("@/hooks/queries/task/use-get-task", () => ({
  default: () => ({ data: { id: "t1", number: 6 } }),
}));
vi.mock("@/hooks/use-project-websocket", () => ({
  useProjectWebSocket: () => {},
}));

afterEach(() => {
  cleanup();
  shortcutRegistry.reset();
  mocks.canGoBack = true;
  mocks.back.mockReset();
  mocks.navigate.mockReset();
});

function renderLayout(children?: ReactNode, rail?: ReactNode) {
  return render(
    <ShortcutTestWrapper>
      <TaskLayout taskId="t1" projectId="p1" workspaceId="w1" rail={rail}>
        {children ?? <div>Task body</div>}
      </TaskLayout>
    </ShortcutTestWrapper>,
  );
}

describe("TaskLayout back navigation", () => {
  it("uses router history when going back from the button or Escape", () => {
    renderLayout();

    fireEvent.click(
      screen.getByRole("button", { name: "navigation:settingsLayout.back" }),
    );
    expect(mocks.back).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(mocks.back).toHaveBeenCalledTimes(2);
  });

  it("falls back to the project board when there is no browser history", () => {
    mocks.canGoBack = false;
    renderLayout();

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(mocks.back).not.toHaveBeenCalled();
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
      params: { workspaceId: "w1", projectId: "p1" },
    });
  });

  it("ignores Escape while typing in an input or when an overlay is open", () => {
    renderLayout(
      <>
        <input aria-label="Task title" />
        <div role="dialog" />
      </>,
    );

    fireEvent.keyDown(screen.getByLabelText("Task title"), { key: "Escape" });
    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(mocks.back).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("toggles the properties rail with Mod+I and the header panel button", () => {
    renderLayout(<div>Task body</div>, <div>Properties rail</div>);

    const toggleButton = screen.getByRole("button", {
      name: "navigation:shortcuts.items.toggleTaskDetails",
    });
    expect(toggleButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Properties rail")).toBeInTheDocument();

    fireEvent.keyDown(document.body, {
      key: "i",
      code: "KeyI",
      ctrlKey: true,
    });
    expect(screen.queryByText("Properties rail")).toBeNull();
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggleButton);
    expect(screen.getByText("Properties rail")).toBeInTheDocument();
    expect(toggleButton).toHaveAttribute("aria-pressed", "true");
  });
});

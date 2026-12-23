import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import type { ProjectView } from "./project-views";
import { useProjectViewShortcuts } from "./use-project-view-shortcuts";

function Harness({
  goToView,
  currentView = "board",
  enabled = true,
}: {
  goToView: (view: ProjectView) => void;
  currentView?: ProjectView;
  enabled?: boolean;
}) {
  useProjectViewShortcuts(goToView, currentView, enabled);
  return null;
}

const press = (init: KeyboardEventInit) =>
  fireEvent.keyDown(document.body, init);

afterEach(() => {
  cleanup();
  shortcutRegistry.reset();
});

describe("useProjectViewShortcuts", () => {
  it("switches to board, list, and calendar views with v b / v l / v c", () => {
    const goToView = vi.fn();
    render(
      <ShortcutTestWrapper>
        <Harness goToView={goToView} />
      </ShortcutTestWrapper>,
    );

    press({ key: "v", code: "KeyV" });
    press({ key: "l", code: "KeyL" });
    press({ key: "v", code: "KeyV" });
    press({ key: "c", code: "KeyC" });
    press({ key: "v", code: "KeyV" });
    press({ key: "b", code: "KeyB" });

    expect(goToView.mock.calls).toEqual([["list"], ["calendar"], ["board"]]);
  });

  it("toggles between board and list with mod+b", () => {
    const goToView = vi.fn();
    const { rerender } = render(
      <ShortcutTestWrapper>
        <Harness goToView={goToView} currentView="board" />
      </ShortcutTestWrapper>,
    );

    press({ key: "b", code: "KeyB", ctrlKey: true });
    expect(goToView).toHaveBeenLastCalledWith("list");

    rerender(
      <ShortcutTestWrapper>
        <Harness goToView={goToView} currentView="list" />
      </ShortcutTestWrapper>,
    );
    press({ key: "b", code: "KeyB", ctrlKey: true });
    expect(goToView).toHaveBeenLastCalledWith("board");
  });

  it("does nothing when disabled", () => {
    const goToView = vi.fn();
    render(
      <ShortcutTestWrapper>
        <Harness goToView={goToView} enabled={false} />
      </ShortcutTestWrapper>,
    );

    press({ key: "v", code: "KeyV" });
    press({ key: "l", code: "KeyL" });
    press({ key: "b", code: "KeyB", ctrlKey: true });

    expect(goToView).not.toHaveBeenCalled();
  });
});

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useCustomShortcutsStore } from "@/lib/shortcuts/custom-shortcuts";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutsSettingsPage } from "./shortcuts-settings-page";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) =>
      params?.actions ? `${key}:${params.actions}` : key,
  }),
}));

vi.mock("@/components/page-title", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  shortcutRegistry.reset();
  useCustomShortcutsStore.getState().resetAllShortcuts();
  vi.useRealTimers();
});

describe("ShortcutsSettingsPage", () => {
  it("renders shortcut categories and filters by search query", () => {
    render(<ShortcutsSettingsPage />);

    expect(
      screen.getByText("navigation:shortcuts.categories.navigation"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("navigation:shortcuts.categories.calendar"),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText("settings:shortcutsPage.searchPlaceholder"),
      { target: { value: "calendarToday" } },
    );

    expect(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.calendarToday",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("navigation:shortcuts.items.goToInbox"),
    ).toBeNull();
  });

  it("suspends shortcutRegistry while recording and commits a single key after the sequence timer", () => {
    vi.useFakeTimers();
    render(<ShortcutsSettingsPage />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.createTask",
      }),
    );
    expect(shortcutRegistry.isSuspended()).toBe(true);

    fireEvent.keyDown(window, { key: "z", code: "KeyZ" });
    expect(
      screen.getByText("settings:shortcutsPage.pressNextKey"),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(shortcutRegistry.isSuspended()).toBe(false);
    expect(useCustomShortcutsStore.getState().overrides.createTask).toEqual([
      "z",
    ]);
  });

  it("records a 2-key sequence when a second plain key arrives quickly", () => {
    vi.useFakeTimers();
    render(<ShortcutsSettingsPage />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.createTask",
      }),
    );
    fireEvent.keyDown(window, { key: "g", code: "KeyG" });
    fireEvent.keyDown(window, { key: "x", code: "KeyX" });

    expect(useCustomShortcutsStore.getState().overrides.createTask).toEqual([
      "g x",
    ]);
    expect(shortcutRegistry.isSuspended()).toBe(false);
  });

  it("cancels recording on Escape without modifying the binding", () => {
    render(<ShortcutsSettingsPage />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.createTask",
      }),
    );
    expect(shortcutRegistry.isSuspended()).toBe(true);

    fireEvent.keyDown(window, { key: "Escape", code: "Escape" });

    expect(shortcutRegistry.isSuspended()).toBe(false);
    expect(useCustomShortcutsStore.getState().overrides).toEqual({});
  });

  it("detects conflicts and lets the user replace the conflicting shortcut", () => {
    render(<ShortcutsSettingsPage />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.createTask",
      }),
    );
    fireEvent.keyDown(window, { key: "g", code: "KeyG" });
    fireEvent.keyDown(window, { key: "i", code: "KeyI" });

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("navigation:shortcuts.items.goToInbox");

    fireEvent.click(
      screen.getByRole("button", { name: "settings:shortcutsPage.replace" }),
    );

    expect(useCustomShortcutsStore.getState().overrides.createTask).toEqual([
      "g i",
    ]);
    expect(useCustomShortcutsStore.getState().overrides.goToInbox).toEqual([]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("supports unbinding, filtering to customized, per-row reset, and reset all", () => {
    render(<ShortcutsSettingsPage />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.createTask",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "settings:shortcutsPage.unbind" }),
    );
    expect(useCustomShortcutsStore.getState().overrides.createTask).toEqual([]);

    fireEvent.click(
      screen.getByRole("button", {
        name: "navigation:shortcuts.items.openSearch",
      }),
    );
    fireEvent.keyDown(window, {
      key: "K",
      code: "KeyK",
      ctrlKey: true,
      altKey: true,
    });
    expect(useCustomShortcutsStore.getState().overrides.openSearch).toEqual([
      "mod+alt+k",
    ]);

    fireEvent.click(
      screen.getByRole("tab", {
        name: /settings:shortcutsPage\.filterCustomized/,
      }),
    );
    expect(
      screen.getByText("navigation:shortcuts.items.createTask"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("navigation:shortcuts.items.openSearch"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("navigation:shortcuts.items.goToInbox"),
    ).toBeNull();

    const resetButtons = screen.getAllByRole("button", {
      name: "settings:shortcutsPage.resetOne",
    });
    fireEvent.click(resetButtons[0]);
    expect(
      useCustomShortcutsStore.getState().overrides.openSearch,
    ).toBeUndefined();

    fireEvent.click(
      screen.getByRole("button", { name: "settings:shortcutsPage.resetAll" }),
    );
    expect(useCustomShortcutsStore.getState().overrides).toEqual({});
    expect(
      screen.getByText("settings:shortcutsPage.noCustomized"),
    ).toBeInTheDocument();
  });
});

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { useCustomShortcutsStore } from "@/lib/shortcuts/custom-shortcuts";
import { parseBinding } from "@/lib/shortcuts/key-combo";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import { ShortcutsPanel } from "./shortcuts-panel";
import { useShortcutsPanelStore } from "./shortcuts-panel-store";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

beforeEach(() => {
  useShortcutsPanelStore.setState({ open: false });
});

afterEach(() => {
  cleanup();
  useCustomShortcutsStore.getState().resetAllShortcuts();
});

const renderPanel = (onCustomize?: () => void) =>
  render(
    <ShortcutTestWrapper>
      <ShortcutsPanel onCustomize={onCustomize} />
    </ShortcutTestWrapper>,
  );

const hasRow = (label: string) =>
  screen
    .queryAllByRole("listitem")
    .some((row) => row.textContent?.startsWith(label));

const search = () =>
  screen.getByLabelText("navigation:shortcuts.searchPlaceholder");

describe("ShortcutsPanel", () => {
  it("opens with ? and lists the catalog by section", async () => {
    renderPanel();
    fireEvent.keyDown(document.body, {
      key: "?",
      code: "Slash",
      shiftKey: true,
    });
    expect(
      await screen.findByText("navigation:shortcuts.categories.navigation"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("navigation:shortcuts.items.goToInbox"),
    ).toBeInTheDocument();
  });

  it("filters by label and by key name", async () => {
    useShortcutsPanelStore.setState({ open: true });
    renderPanel();
    fireEvent.change(
      await screen.findByLabelText("navigation:shortcuts.searchPlaceholder"),
      {
        target: { value: "inbox" },
      },
    );
    expect(hasRow("navigation:shortcuts.items.goToInbox")).toBe(true);
    expect(hasRow("navigation:shortcuts.items.createTask")).toBe(false);

    fireEvent.change(search(), { target: { value: "ctrl" } });
    expect(hasRow("navigation:shortcuts.items.openCommandMenu")).toBe(true);
    expect(hasRow("navigation:shortcuts.items.createTask")).toBe(false);
  });

  it("clears the search on the first Escape and closes on the second", async () => {
    useShortcutsPanelStore.setState({ open: true });
    renderPanel();
    const input = await screen.findByLabelText(
      "navigation:shortcuts.searchPlaceholder",
    );
    fireEvent.change(input, { target: { value: "inbox" } });
    fireEvent.keyDown(input, { key: "Escape" });
    await act(async () => {});
    expect(search()).toHaveValue("");
    expect(useShortcutsPanelStore.getState().open).toBe(true);

    fireEvent.keyDown(search(), { key: "Escape" });
    await act(async () => {});
    expect(useShortcutsPanelStore.getState().open).toBe(false);
  });

  it("lists plugin layout shortcuts while they are active", async () => {
    const unregister = shortcutRegistry.register({
      id: "plugin:gantt:timeline",
      bindings: [parseBinding("v g")],
      scope: "view",
      listing: { label: "Timeline", keys: ["v g"], category: "views" },
      handler: vi.fn(),
    });
    useShortcutsPanelStore.setState({ open: true });
    renderPanel();

    expect(await screen.findByText("Timeline")).toBeInTheDocument();
    fireEvent.change(search(), { target: { value: "timeline" } });
    expect(hasRow("Timeline")).toBe(true);
    expect(hasRow("navigation:shortcuts.items.goToInbox")).toBe(false);

    act(() => unregister());
    fireEvent.change(search(), { target: { value: "" } });
    expect(hasRow("Timeline")).toBe(false);
  });

  it("blocks background single-key shortcuts while open", async () => {
    const createHandler = vi.fn();
    const unregister = shortcutRegistry.register({
      id: "createTask",
      bindings: [parseBinding("c")],
      scope: "global",
      handler: createHandler,
    });
    useShortcutsPanelStore.setState({ open: true });
    renderPanel();
    await screen.findByLabelText("navigation:shortcuts.searchPlaceholder");

    fireEvent.keyDown(document.body, { key: "c", code: "KeyC" });
    expect(createHandler).not.toHaveBeenCalled();

    unregister();
  });

  it("closes when pressing mod+/ while open", async () => {
    useShortcutsPanelStore.setState({ open: true });
    renderPanel();
    const input = await screen.findByLabelText(
      "navigation:shortcuts.searchPlaceholder",
    );

    fireEvent.keyDown(input, { key: "/", code: "Slash", ctrlKey: true });
    await act(async () => {});
    expect(useShortcutsPanelStore.getState().open).toBe(false);
  });

  it("does not clear search or close on Escape during IME composition", async () => {
    useShortcutsPanelStore.setState({ open: true });
    renderPanel();
    const input = await screen.findByLabelText(
      "navigation:shortcuts.searchPlaceholder",
    );
    fireEvent.change(input, { target: { value: "inbox" } });

    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    await act(async () => {});
    expect(search()).toHaveValue("inbox");
    expect(useShortcutsPanelStore.getState().open).toBe(true);
  });

  it("reflects custom/unbound shortcuts and triggers onCustomize from the header", async () => {
    const onCustomize = vi.fn();
    useCustomShortcutsStore.getState().unbindShortcut("createTask");
    useShortcutsPanelStore.setState({ open: true });
    renderPanel(onCustomize);

    expect(
      await screen.findByText("navigation:shortcuts.unbound"),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "navigation:shortcuts.customize" }),
    );
    expect(onCustomize).toHaveBeenCalledTimes(1);
    expect(useShortcutsPanelStore.getState().open).toBe(false);
  });
});

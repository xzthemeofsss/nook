import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { BanIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { createPortal } from "react-dom";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { RowAction } from "./row-action";
import { RowActionsContextMenu } from "./row-actions-context-menu";

function dispatchContextMenu(target: Element) {
  const event = createEvent.contextMenu(target);
  fireEvent(target, event);
  return event;
}

describe("RowActionsContextMenu", () => {
  beforeEach(() => {
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("opens all actions on right-click, separates destructive items, calls onSelect, and respects disabled", async () => {
    const onEdit = vi.fn();
    const onDisabled = vi.fn();
    const onDelete = vi.fn();
    const actions: RowAction[] = [
      { id: "edit", label: "Edit", icon: PencilIcon, onSelect: onEdit },
      {
        id: "disabled",
        label: "Archive",
        icon: BanIcon,
        onSelect: onDisabled,
        disabled: true,
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2Icon,
        onSelect: onDelete,
        destructive: true,
      },
    ];

    render(
      <RowActionsContextMenu actions={actions}>
        <div>Row content</div>
      </RowActionsContextMenu>,
    );

    const row = screen.getByText("Row content");
    const openEvent = dispatchContextMenu(row);

    expect(openEvent.defaultPrevented).toBe(true);
    expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "Archive" })).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeVisible();
    expect(screen.getByRole("separator")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(onDisabled).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledTimes(1);

    dispatchContextMenu(row);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("preserves the native context menu on input, textarea, and contenteditable targets", () => {
    const actions: RowAction[] = [
      { id: "edit", label: "Edit", icon: PencilIcon, onSelect: vi.fn() },
    ];

    render(
      <RowActionsContextMenu actions={actions}>
        <div>
          <input aria-label="Name" />
          <textarea aria-label="Notes" />
          <div contentEditable suppressContentEditableWarning>
            Editable text
          </div>
        </div>
      </RowActionsContextMenu>,
    );

    const inputEvent = dispatchContextMenu(screen.getByLabelText("Name"));
    expect(inputEvent.defaultPrevented).toBe(false);
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();

    const textareaEvent = dispatchContextMenu(screen.getByLabelText("Notes"));
    expect(textareaEvent.defaultPrevented).toBe(false);
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();

    const editableEvent = dispatchContextMenu(
      screen.getByText("Editable text"),
    );
    expect(editableEvent.defaultPrevented).toBe(false);
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
  });

  it("does not open the row context menu when right-clicking a portalled child", () => {
    const actions: RowAction[] = [
      { id: "edit", label: "Edit", icon: PencilIcon, onSelect: vi.fn() },
    ];

    render(
      <RowActionsContextMenu actions={actions}>
        <div>
          <span>Row body</span>
          {createPortal(<div>Portalled popup</div>, document.body)}
        </div>
      </RowActionsContextMenu>,
    );

    const portalEvent = dispatchContextMenu(
      screen.getByText("Portalled popup"),
    );
    expect(portalEvent.defaultPrevented).toBe(false);
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
  });

  it("keeps the native context menu when actions is empty and does not remount children when toggling actions", () => {
    const actions: RowAction[] = [
      { id: "edit", label: "Edit", icon: PencilIcon, onSelect: vi.fn() },
    ];
    const { rerender } = render(
      <RowActionsContextMenu actions={[]}>
        <div>Read-only row</div>
      </RowActionsContextMenu>,
    );

    const initialRow = screen.getByText("Read-only row");
    const event = dispatchContextMenu(initialRow);
    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole("menu")).toBeNull();

    rerender(
      <RowActionsContextMenu actions={actions}>
        <div>Read-only row</div>
      </RowActionsContextMenu>,
    );
    expect(screen.getByText("Read-only row")).toBe(initialRow);
  });
});

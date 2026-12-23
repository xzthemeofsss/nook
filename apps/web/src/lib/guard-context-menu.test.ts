import type { BaseUIEvent } from "@base-ui/react/types";
import type { SyntheticEvent } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  guardContextMenu,
  isEditableContextMenuTarget,
} from "./guard-context-menu";

function createContextMenuEvent(
  currentTarget: Element,
  target: EventTarget | null,
  type: "contextmenu" | "touchstart" = "contextmenu",
) {
  const preventBaseUIHandler = vi.fn();
  const stopPropagation = vi.fn();
  const event = {
    type,
    currentTarget,
    target,
    preventBaseUIHandler,
    stopPropagation,
  } as unknown as BaseUIEvent<SyntheticEvent>;
  return { event, preventBaseUIHandler, stopPropagation };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("isEditableContextMenuTarget", () => {
  it("returns true for input, textarea, and contenteditable targets", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const editableTrue = document.createElement("div");
    editableTrue.setAttribute("contenteditable", "true");
    const editableEmpty = document.createElement("div");
    editableEmpty.setAttribute("contenteditable", "");
    const editablePlaintext = document.createElement("div");
    editablePlaintext.setAttribute("contenteditable", "plaintext-only");
    const nestedSpan = document.createElement("span");
    const textNode = document.createTextNode("hello");
    nestedSpan.append(textNode);
    editableTrue.append(nestedSpan);

    const editableFlagged = document.createElement("div");
    Object.defineProperty(editableFlagged, "isContentEditable", {
      value: true,
    });

    expect(isEditableContextMenuTarget(input)).toBe(true);
    expect(isEditableContextMenuTarget(textarea)).toBe(true);
    expect(isEditableContextMenuTarget(editableTrue)).toBe(true);
    expect(isEditableContextMenuTarget(editableEmpty)).toBe(true);
    expect(isEditableContextMenuTarget(editablePlaintext)).toBe(true);
    expect(isEditableContextMenuTarget(nestedSpan)).toBe(true);
    expect(isEditableContextMenuTarget(textNode)).toBe(true);
    expect(isEditableContextMenuTarget(editableFlagged)).toBe(true);
  });

  it("returns false for non-editable elements and null", () => {
    const button = document.createElement("button");
    const div = document.createElement("div");
    const span = document.createElement("span");
    const textNode = document.createTextNode("label");
    span.append(textNode);
    div.append(button, span);

    expect(isEditableContextMenuTarget(button)).toBe(false);
    expect(isEditableContextMenuTarget(div)).toBe(false);
    expect(isEditableContextMenuTarget(span)).toBe(false);
    expect(isEditableContextMenuTarget(textNode)).toBe(false);
    expect(isEditableContextMenuTarget(null)).toBe(false);
  });
});

describe("guardContextMenu", () => {
  it("allows own non-editable DOM targets", () => {
    const row = document.createElement("div");
    const label = document.createElement("span");
    row.append(label);
    document.body.append(row);

    const { event, preventBaseUIHandler } = createContextMenuEvent(row, label);
    guardContextMenu(event);

    expect(preventBaseUIHandler).not.toHaveBeenCalled();
  });

  it("prevents Base UI handling and stops propagation for editable contextmenu targets inside the row", () => {
    const row = document.createElement("div");
    const input = document.createElement("input");
    row.append(input);
    document.body.append(row);

    const { event, preventBaseUIHandler, stopPropagation } =
      createContextMenuEvent(row, input, "contextmenu");
    guardContextMenu(event);

    expect(preventBaseUIHandler).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
  });

  it("prevents Base UI handling without stopping propagation for editable touchstart targets", () => {
    const row = document.createElement("div");
    const input = document.createElement("input");
    row.append(input);
    document.body.append(row);

    const { event, preventBaseUIHandler, stopPropagation } =
      createContextMenuEvent(row, input, "touchstart");
    guardContextMenu(event);

    expect(preventBaseUIHandler).toHaveBeenCalledTimes(1);
    expect(stopPropagation).not.toHaveBeenCalled();
  });

  it("prevents Base UI handling without stopping propagation for portalled targets outside the row", () => {
    const row = document.createElement("div");
    const portalledItem = document.createElement("div");
    document.body.append(row, portalledItem);

    const { event, preventBaseUIHandler, stopPropagation } =
      createContextMenuEvent(row, portalledItem, "contextmenu");
    guardContextMenu(event);

    expect(preventBaseUIHandler).toHaveBeenCalledTimes(1);
    expect(stopPropagation).not.toHaveBeenCalled();
  });
});

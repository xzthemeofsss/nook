import type { BaseUIEvent } from "@base-ui/react/types";
import type { SyntheticEvent } from "react";
import { isOwnDomEvent } from "@/lib/is-own-dom-event";

const EDITABLE_CONTEXT_MENU_SELECTOR =
  'input, textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';

function getContextMenuTargetElement(
  target: EventTarget | null,
): Element | null {
  if (target instanceof Element) {
    return target;
  }
  if (target instanceof Node) {
    return target.parentElement;
  }
  return null;
}

export function isEditableContextMenuTarget(
  target: EventTarget | null,
): boolean {
  const element = getContextMenuTargetElement(target);
  if (!element) {
    return false;
  }
  if (element instanceof HTMLElement && element.isContentEditable) {
    return true;
  }
  return element.closest(EDITABLE_CONTEXT_MENU_SELECTOR) !== null;
}

export function guardContextMenu(event: BaseUIEvent<SyntheticEvent>): void {
  if (!isOwnDomEvent(event)) {
    event.preventBaseUIHandler();
    return;
  }

  if (isEditableContextMenuTarget(event.target)) {
    event.preventBaseUIHandler();
    if (event.type === "contextmenu") {
      // Base UI registers a document-level contextmenu listener that calls
      // preventDefault() for any descendant of the trigger; stopping
      // propagation keeps the browser's native copy/paste menu on inputs.
      event.stopPropagation();
    }
  }
}

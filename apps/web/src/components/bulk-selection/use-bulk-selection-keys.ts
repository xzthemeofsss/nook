import { useEffect } from "react";
import { isComposing } from "@/lib/is-composing";
import {
  isEditableTarget,
  isInsideBlockingPopup,
} from "@/lib/shortcuts/registry";

export function isInsidePopup(target: EventTarget | null) {
  return isInsideBlockingPopup(target);
}

type Selection = {
  hasSelection: boolean;
  selectAll: () => void;
  clearSelection: () => void;
};

export function useBulkSelectionKeys({
  hasSelection,
  selectAll,
  clearSelection,
}: Selection) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isComposing(event)) return;
      const target = event.target;
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "a"
      ) {
        if (isEditableTarget(target) || isInsideBlockingPopup(target)) return;
        event.preventDefault();
        selectAll();
      }

      if (event.key === "Escape") {
        if (!hasSelection) return;
        if (isInsideBlockingPopup(target)) return;
        event.preventDefault();
        clearSelection();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [hasSelection, selectAll, clearSelection]);
}

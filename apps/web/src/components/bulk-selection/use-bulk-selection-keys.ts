import { useEffect } from "react";
import { isComposing } from "@/lib/is-composing";
import {
  isEditableTarget,
  isInsideBlockingPopup,
  matchesEffectiveShortcut,
  shortcutRegistry,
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
      if (
        event.defaultPrevented ||
        isComposing(event) ||
        shortcutRegistry.isSuspended()
      ) {
        return;
      }
      const target = event.target;
      if (matchesEffectiveShortcut("selectAll", event)) {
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

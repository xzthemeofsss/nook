import { useEffect, useRef } from "react";
import { isComposing } from "@/lib/is-composing";
import {
  isEditableTarget,
  isInsideBlockingPopup,
  matchesEffectiveShortcut,
  shortcutRegistry,
} from "@/lib/shortcuts/registry";

export function useFindShortcut(onFind: () => void) {
  const handler = useRef(onFind);
  handler.current = onFind;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        isComposing(event) ||
        shortcutRegistry.isSuspended() ||
        isInsideBlockingPopup(event.target)
      ) {
        return;
      }
      if (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        isEditableTarget(event.target)
      ) {
        return;
      }
      if (!matchesEffectiveShortcut("findInProject", event)) return;
      event.preventDefault();
      handler.current();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

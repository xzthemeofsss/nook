import { useEffect, useRef } from "react";
import { isComposing } from "@/lib/is-composing";
import { isInsideBlockingPopup } from "@/lib/shortcuts/registry";

export function useFindShortcut(onFind: () => void) {
  const handler = useRef(onFind);
  handler.current = onFind;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        isComposing(event) ||
        event.altKey ||
        event.shiftKey ||
        isInsideBlockingPopup(event.target)
      ) {
        return;
      }
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "f")
        return;
      event.preventDefault();
      handler.current();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

import { useEffect, useLayoutEffect, useRef } from "react";
import { SHORTCUTS, type ShortcutDefinition, type ShortcutId } from "./catalog";
import { useCustomShortcutsStore } from "./custom-shortcuts";
import { parseBinding } from "./key-combo";
import { type ShortcutScope, shortcutRegistry } from "./registry";

type UseShortcutOptions = {
  enabled?: boolean;
  scope?: ShortcutScope;
};

export function useShortcut(
  id: ShortcutId,
  handler: (event: KeyboardEvent) => void,
  { enabled = true, scope }: UseShortcutOptions = {},
) {
  const handlerRef = useRef(handler);
  useLayoutEffect(() => {
    handlerRef.current = handler;
  });

  const definition: ShortcutDefinition = SHORTCUTS[id];
  const customKeys = useCustomShortcutsStore((state) => state.overrides[id]);
  const effectiveKeys = customKeys ?? definition.keys;
  const resolvedScope = scope ?? definition.scope ?? "global";

  useEffect(() => {
    if (!enabled || effectiveKeys.length === 0) return;
    return shortcutRegistry.register({
      id,
      bindings: effectiveKeys.map(parseBinding),
      scope: resolvedScope,
      allowInInput: definition.allowInInput,
      allowInPopup: definition.allowInPopup,
      handler: (event) => handlerRef.current(event),
    });
  }, [definition, effectiveKeys, enabled, id, resolvedScope]);
}

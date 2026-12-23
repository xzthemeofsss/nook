import { SHORTCUTS, type ShortcutId } from "@/lib/shortcuts/catalog";
import { useCustomShortcutsStore } from "@/lib/shortcuts/custom-shortcuts";
import { BindingKeys, type BindingKeysProps } from "./binding-keys";

type ShortcutKeysProps = Omit<BindingKeysProps, "bindings"> & {
  id: ShortcutId;
};

export function shortcutBindings(id: ShortcutId): readonly string[] {
  const definition = SHORTCUTS[id];
  return "display" in definition ? definition.display : definition.keys;
}

export function useShortcutBindings(id: ShortcutId): readonly string[] {
  const customKeys = useCustomShortcutsStore((state) => state.overrides[id]);
  return customKeys !== undefined ? customKeys : shortcutBindings(id);
}

export function ShortcutKeys({ id, ...props }: ShortcutKeysProps) {
  const bindings = useShortcutBindings(id);
  if (bindings.length === 0) return null;
  return <BindingKeys bindings={bindings} {...props} />;
}

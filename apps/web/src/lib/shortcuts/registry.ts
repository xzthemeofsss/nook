import { isComposing } from "@/lib/is-composing";
import type { ShortcutCategory, ShortcutId } from "./catalog";
import { getEffectiveKeys, useCustomShortcutsStore } from "./custom-shortcuts";
import {
  type Binding,
  type KeyCombo,
  matchesCombo,
  parseBinding,
} from "./key-combo";
import { isMacPlatform } from "./platform";

export type ShortcutScope = "global" | "view" | "task" | "overlay";

const RANK: Record<ShortcutScope, number> = {
  global: 0,
  view: 1,
  task: 2,
  overlay: 3,
};

const MODIFIER_KEYS = new Set(["Shift", "Meta", "Control", "Alt", "CapsLock"]);
const EDITABLE =
  "textarea, select, [contenteditable=''], [contenteditable='true'], .ProseMirror, input:not([type='checkbox']):not([type='radio']):not([type='button']):not([type='submit'])";
const CONTROL =
  "button, a[href], select, summary, [role='button'], [role='link'], [role='menuitem'], [role='option'], [role='checkbox'], [role='switch'], [role='tab']";
const CONTROL_KEYS = new Set(["enter", "space"]);
const POPUP =
  "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], [data-slot='dialog-popup'], [data-slot='alert-dialog-popup'], [data-slot='command-dialog-popup'], [data-slot='sheet-popup'], [data-slot='menu-popup'], [data-slot='popover-popup'], [data-slot='select-popup'], [data-slot='combobox-popup'], [data-slot='autocomplete-popup']";
const BLOCKING_MODAL =
  "[role='dialog'], [role='alertdialog'], [data-slot='dialog-popup'], [data-slot='alert-dialog-popup'], [data-slot='command-dialog-popup'], [data-slot='sheet-popup']";

export type ShortcutListing = {
  label: string;
  keys: readonly string[];
  category: ShortcutCategory;
};

export type ListedShortcut = ShortcutListing & { id: string };

export type ShortcutRegistration = {
  id?: string;
  bindings: Binding[];
  scope: ShortcutScope;
  allowInInput?: boolean;
  allowInPopup?: boolean;
  listing?: ShortcutListing;
  handler: (event: KeyboardEvent) => void;
};

type Entry = ShortcutRegistration & { token: number };
type PendingKey = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
>;

export function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.contentEditable === "true")
  )
    return true;
  return Boolean(target.closest(EDITABLE));
}

export function isInsideBlockingPopup(target: EventTarget | null): boolean {
  if (target instanceof Element) {
    if (target.closest("[data-shortcuts='allow']")) return false;
    const popup = target.closest(POPUP);
    if (
      popup &&
      !popup.hasAttribute("data-closed") &&
      !popup.closest("[hidden]")
    ) {
      return true;
    }
    if (target !== document.body && target !== document.documentElement) {
      return false;
    }
  }
  for (const modal of document.querySelectorAll(BLOCKING_MODAL)) {
    if (
      !modal.hasAttribute("data-closed") &&
      !modal.closest("[hidden]") &&
      !modal.closest("[data-shortcuts='allow']")
    ) {
      return true;
    }
  }
  return false;
}

export function createShortcutRegistry(isMac: boolean, sequenceTimeout = 2000) {
  const entries = new Map<number, Entry>();
  const listeners = new Set<() => void>();
  let nextToken = 0;
  let pending: PendingKey | null = null;
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  let listed: ListedShortcut[] = [];
  let suspendedCount = 0;

  const notify = () => {
    for (const listener of listeners) listener();
  };

  const setPending = (value: PendingKey | null) => {
    pending = value;
    clearTimeout(pendingTimer);
    if (value)
      pendingTimer = setTimeout(() => setPending(null), sequenceTimeout);
    notify();
  };

  const refreshListed = () => {
    const found = new Map<string, ListedShortcut>();
    for (const entry of entries.values()) {
      if (!entry.id || !entry.listing || found.has(entry.id)) continue;
      found.set(entry.id, { id: entry.id, ...entry.listing });
    }
    listed = [...found.values()];
    notify();
  };

  const best = (candidates: Entry[]) =>
    candidates.reduce((winner, entry) =>
      RANK[entry.scope] > RANK[winner.scope] ||
      (RANK[entry.scope] === RANK[winner.scope] && entry.token > winner.token)
        ? entry
        : winner,
    );

  const run = (entry: Entry, event: KeyboardEvent) => {
    event.preventDefault();
    entry.handler(event);
  };

  const isChord = (binding: Binding) =>
    binding[0].mod || binding[0].ctrl || binding[0].alt;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (suspendedCount > 0) {
      if (pending) setPending(null);
      return false;
    }
    if (event.defaultPrevented || isComposing(event)) return false;
    if (MODIFIER_KEYS.has(event.key)) return false;

    const editable = isEditableTarget(event.target);
    const control =
      event.target instanceof Element ? event.target.closest(CONTROL) : null;
    const onControl = Boolean(
      control && !control.hasAttribute("data-shortcut-surface"),
    );
    const popup = isInsideBlockingPopup(event.target);
    const eligible = [...entries.values()].filter(
      (entry) =>
        (!editable || entry.allowInInput) &&
        (!popup || entry.allowInPopup || entry.scope === "overlay"),
    );
    const matches = (combo: KeyCombo, key: PendingKey) =>
      matchesCombo(combo, key, isMac);
    const matching = (
      candidates: Entry[],
      test: (binding: Binding) => boolean,
    ) =>
      candidates.filter((entry) =>
        entry.bindings.some(
          (binding) =>
            (!editable || isChord(binding)) &&
            !(
              onControl &&
              !isChord(binding) &&
              CONTROL_KEYS.has(binding[0].key)
            ) &&
            test(binding),
        ),
      );

    if (pending) {
      const first = pending;
      setPending(null);
      const sequences = matching(
        eligible,
        (binding) =>
          binding.length === 2 &&
          matches(binding[0], first) &&
          matches(binding[1], event),
      );
      if (sequences.length > 0) {
        run(best(sequences), event);
        return true;
      }
    }

    const singles = matching(
      eligible,
      (binding) => binding.length === 1 && matches(binding[0], event),
    );
    if (singles.length > 0) {
      run(best(singles), event);
      return true;
    }

    const startsSequence = matching(
      eligible,
      (binding) => binding.length === 2 && matches(binding[0], event),
    );
    if (startsSequence.length > 0) {
      event.preventDefault();
      setPending({
        key: event.key,
        code: event.code,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
      });
      return true;
    }
    return false;
  };

  return {
    register(registration: ShortcutRegistration) {
      const token = nextToken++;
      entries.set(token, { ...registration, token });
      if (registration.listing) refreshListed();
      return () => {
        entries.delete(token);
        if (registration.listing) refreshListed();
      };
    },
    handleKeyDown,
    getPendingKey: () => pending?.key ?? null,
    getContinuations() {
      const first = pending;
      if (!first) return [];
      const found = new Map<string, { next: KeyCombo; label?: string }>();
      for (const entry of entries.values()) {
        if (!entry.id || found.has(entry.id)) continue;
        const binding = entry.bindings.find(
          (candidate) =>
            candidate.length === 2 && matchesCombo(candidate[0], first, isMac),
        );
        if (binding) {
          found.set(entry.id, {
            next: binding[1],
            label: entry.listing?.label,
          });
        }
      }
      return [...found].map(([id, continuation]) => ({ id, ...continuation }));
    },
    getListed: () => listed,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    suspend() {
      suspendedCount += 1;
      if (pending) setPending(null);
      else notify();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        suspendedCount = Math.max(0, suspendedCount - 1);
        notify();
      };
    },
    isSuspended: () => suspendedCount > 0,
    reset() {
      entries.clear();
      listed = [];
      suspendedCount = 0;
      setPending(null);
    },
  };
}

export type ShortcutRegistry = ReturnType<typeof createShortcutRegistry>;

export const shortcutRegistry = createShortcutRegistry(isMacPlatform());

export function matchesEffectiveShortcut(
  id: ShortcutId,
  event: KeyboardEvent,
  isMac = isMacPlatform(),
): boolean {
  const keys = getEffectiveKeys(
    id,
    useCustomShortcutsStore.getState().overrides,
  );
  return keys.some((key) => {
    const binding = parseBinding(key);
    return binding.length === 1 && matchesCombo(binding[0], event, isMac);
  });
}

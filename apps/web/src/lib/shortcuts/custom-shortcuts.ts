import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import {
  SHORTCUTS,
  type ShortcutCategory,
  type ShortcutDefinition,
  type ShortcutId,
} from "./catalog";
import { type KeyCombo, parseBinding } from "./key-combo";

export type ShortcutOverrides = Partial<Record<ShortcutId, readonly string[]>>;

export const CUSTOM_SHORTCUTS_STORAGE_KEY = "kaneo:custom-shortcuts:v1";

const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ShortcutId[];

const INBOX_NON_COLLIDING = new Set<ShortcutCategory>([
  "tasks",
  "list",
  "calendar",
  "views",
  "filters",
]);

const CALENDAR_NON_COLLIDING = new Set<ShortcutCategory>([
  "tasks",
  "list",
  "inbox",
]);

const DETAIL_ONLY_SHORTCUTS = new Set<ShortcutId>([
  "nextTaskDetail",
  "previousTaskDetail",
  "toggleTaskDetails",
]);

const DETAIL_NON_COLLIDING = new Set<ShortcutCategory>([
  "list",
  "inbox",
  "calendar",
]);

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return typeof localStorage !== "undefined"
        ? localStorage.getItem(name)
        : null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(name, value);
      }
    } catch {
      // Ignore storage quota / security errors.
    }
  },
  removeItem: (name) => {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(name);
      }
    } catch {
      // Ignore storage errors.
    }
  },
};

function formatComboCanonical(combo: KeyCombo): string {
  const parts: string[] = [];
  if (combo.mod) parts.push("mod");
  if (combo.ctrl) parts.push("ctrl");
  if (combo.alt) parts.push("alt");
  if (combo.shift) parts.push("shift");
  if (combo.key) parts.push(combo.key);
  return parts.join("+");
}

export function normalizeBinding(input: string): string {
  const trimmed = input.trim().replace(/\s*\+\s*/g, "+");
  if (!trimmed) return "";
  return parseBinding(trimmed)
    .map(formatComboCanonical)
    .filter(Boolean)
    .join(" ");
}

function normalizeKeys(keys: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const key of keys) {
    const normalized = normalizeBinding(key);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function keysEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function isCustomizableShortcut(id: ShortcutId): boolean {
  if (id === "goToProject") return false;
  const definition: ShortcutDefinition = SHORTCUTS[id];
  return definition.handledElsewhere !== true;
}

export function getEffectiveKeys(
  id: ShortcutId,
  overrides?: ShortcutOverrides,
): readonly string[] {
  const override = overrides?.[id];
  return override !== undefined ? override : SHORTCUTS[id].keys;
}

export function isShortcutCustomized(
  id: ShortcutId,
  overrides?: ShortcutOverrides,
): boolean {
  return overrides?.[id] !== undefined;
}

export function canShortcutsCollide(a: ShortcutId, b: ShortcutId): boolean {
  if (a === b) return false;
  const catA = SHORTCUTS[a].category;
  const catB = SHORTCUTS[b].category;

  if (catA === "editor" || catB === "editor") return false;
  if (
    (catA === "inbox" && INBOX_NON_COLLIDING.has(catB)) ||
    (catB === "inbox" && INBOX_NON_COLLIDING.has(catA))
  ) {
    return false;
  }
  if (
    (catA === "calendar" && CALENDAR_NON_COLLIDING.has(catB)) ||
    (catB === "calendar" && CALENDAR_NON_COLLIDING.has(catA))
  ) {
    return false;
  }
  if (
    (DETAIL_ONLY_SHORTCUTS.has(a) && DETAIL_NON_COLLIDING.has(catB)) ||
    (DETAIL_ONLY_SHORTCUTS.has(b) && DETAIL_NON_COLLIDING.has(catA))
  ) {
    return false;
  }

  return true;
}

function bindingsConflict(candidate: string, existing: string): boolean {
  const stepsA = candidate.split(" ").filter(Boolean);
  const stepsB = existing.split(" ").filter(Boolean);
  if (stepsA.length === 0 || stepsB.length === 0) return false;

  if (stepsA.length === stepsB.length) {
    return stepsA.every((step, index) => step === stepsB[index]);
  }
  return stepsA[0] === stepsB[0];
}

export function findShortcutConflicts(
  targetId: ShortcutId,
  candidateBinding: string,
  overrides: ShortcutOverrides = {},
): ShortcutId[] {
  const candidate = normalizeBinding(candidateBinding);
  if (!candidate) return [];

  const conflicts: ShortcutId[] = [];
  for (const otherId of SHORTCUT_IDS) {
    if (!canShortcutsCollide(targetId, otherId)) continue;
    const effective = getEffectiveKeys(otherId, overrides);
    if (
      effective.some((existing) =>
        bindingsConflict(candidate, normalizeBinding(existing)),
      )
    ) {
      conflicts.push(otherId);
    }
  }
  return conflicts;
}

function applyOverride(
  overrides: ShortcutOverrides,
  id: ShortcutId,
  keys: readonly string[],
): ShortcutOverrides {
  const normalized = normalizeKeys(keys);
  const defaults = normalizeKeys(SHORTCUTS[id].keys);
  const next: ShortcutOverrides = { ...overrides };
  if (keysEqual(normalized, defaults)) {
    delete next[id];
  } else {
    next[id] = normalized;
  }
  return next;
}

type CustomShortcutsState = {
  overrides: ShortcutOverrides;
  setShortcutKeys: (id: ShortcutId, keys: readonly string[]) => void;
  replaceShortcut: (
    id: ShortcutId,
    keys: readonly string[],
    conflictIds: readonly ShortcutId[],
  ) => void;
  unbindShortcut: (id: ShortcutId) => void;
  resetShortcut: (id: ShortcutId) => void;
  resetAllShortcuts: () => void;
};

export const useCustomShortcutsStore = create<CustomShortcutsState>()(
  persist(
    (set) => ({
      overrides: {},
      setShortcutKeys: (id, keys) =>
        set((state) => ({
          overrides: applyOverride(state.overrides, id, keys),
        })),
      replaceShortcut: (id, keys, conflictIds) =>
        set((state) => {
          const next = applyOverride(state.overrides, id, keys);
          for (const conflictId of conflictIds) {
            if (conflictId !== id && isCustomizableShortcut(conflictId)) {
              next[conflictId] = [];
            }
          }
          return { overrides: next };
        }),
      unbindShortcut: (id) =>
        set((state) => ({
          overrides: { ...state.overrides, [id]: [] },
        })),
      resetShortcut: (id) =>
        set((state) => {
          if (state.overrides[id] === undefined) return state;
          const next: ShortcutOverrides = { ...state.overrides };
          delete next[id];
          return { overrides: next };
        }),
      resetAllShortcuts: () => set({ overrides: {} }),
    }),
    {
      name: CUSTOM_SHORTCUTS_STORAGE_KEY,
      storage: createJSONStorage(() =>
        typeof localStorage !== "undefined" ? safeStorage : noopStorage,
      ),
      partialize: (state) => ({ overrides: state.overrides }),
    },
  ),
);

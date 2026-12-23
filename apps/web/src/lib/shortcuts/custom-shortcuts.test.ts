import { afterEach, describe, expect, it } from "vite-plus/test";
import { SHORTCUTS } from "./catalog";
import {
  canShortcutsCollide,
  findShortcutConflicts,
  getEffectiveKeys,
  isCustomizableShortcut,
  isShortcutCustomized,
  normalizeBinding,
  useCustomShortcutsStore,
} from "./custom-shortcuts";

afterEach(() => {
  useCustomShortcutsStore.getState().resetAllShortcuts();
});

describe("custom-shortcuts helpers", () => {
  it("marks handledElsewhere shortcuts and goToProject as non-customizable", () => {
    expect(isCustomizableShortcut("goToProject")).toBe(false);
    expect(isCustomizableShortcut("submit")).toBe(false);
    expect(isCustomizableShortcut("back")).toBe(false);
    expect(isCustomizableShortcut("clearSelection")).toBe(false);
    expect(isCustomizableShortcut("editorBold")).toBe(false);

    expect(isCustomizableShortcut("createTask")).toBe(true);
    expect(isCustomizableShortcut("findInProject")).toBe(true);
    expect(isCustomizableShortcut("selectAll")).toBe(true);
    expect(isCustomizableShortcut("calendarToday")).toBe(true);
  });

  it("normalizes bindings with canonical modifier ordering and whitespace", () => {
    expect(normalizeBinding("  Shift + Mod + K  ")).toBe("mod+shift+k");
    expect(normalizeBinding("alt+ctrl+shift+mod+x")).toBe(
      "mod+ctrl+alt+shift+x",
    );
    expect(normalizeBinding("  G   B ")).toBe("g b");
    expect(normalizeBinding("   ")).toBe("");
  });

  it("returns default keys unless overridden and reports customized status", () => {
    expect(getEffectiveKeys("createTask")).toEqual(SHORTCUTS.createTask.keys);
    expect(isShortcutCustomized("createTask", {})).toBe(false);

    const overrides = { createTask: ["n"] };
    expect(getEffectiveKeys("createTask", overrides)).toEqual(["n"]);
    expect(isShortcutCustomized("createTask", overrides)).toBe(true);
  });

  it("applies scoped collision rules between categories", () => {
    expect(canShortcutsCollide("createTask", "createTask")).toBe(false);
    expect(canShortcutsCollide("toggleLayout", "editorBold")).toBe(false);
    expect(canShortcutsCollide("deleteNotification", "renameTask")).toBe(false);
    expect(canShortcutsCollide("calendarToday", "toggleGroup")).toBe(false);
    expect(canShortcutsCollide("calendarNext", "nextTask")).toBe(false);
    expect(canShortcutsCollide("nextTaskDetail", "nextTask")).toBe(false);
    expect(canShortcutsCollide("toggleTaskDetails", "calendarToday")).toBe(
      false,
    );

    expect(canShortcutsCollide("createTask", "goToHome")).toBe(true);
    expect(canShortcutsCollide("changeStatus", "createTask")).toBe(true);
    expect(canShortcutsCollide("nextTaskDetail", "changeStatus")).toBe(true);
  });

  it("detects exact and 1-key vs 2-key prefix conflicts", () => {
    expect(findShortcutConflicts("createTask", "g i", {})).toContain(
      "goToInbox",
    );
    expect(findShortcutConflicts("createTask", "g", {})).toEqual(
      expect.arrayContaining(["goToHome", "goToInbox", "goToBoard"]),
    );
    expect(findShortcutConflicts("goToHome", "c x", {})).toContain(
      "createTask",
    );
    expect(
      findShortcutConflicts("createTask", "c", { createTask: ["n"] }),
    ).not.toContain("createTask");
  });
});

describe("useCustomShortcutsStore", () => {
  it("stores overrides, removes override when set back to default, unbinds, replaces, and resets", () => {
    const store = () => useCustomShortcutsStore.getState();

    store().setShortcutKeys("createTask", ["Shift+N"]);
    expect(store().overrides.createTask).toEqual(["shift+n"]);

    store().setShortcutKeys("createTask", ["c"]);
    expect(store().overrides.createTask).toBeUndefined();

    store().unbindShortcut("createTask");
    expect(store().overrides.createTask).toEqual([]);

    store().replaceShortcut("createTask", ["g i"], ["goToInbox"]);
    expect(store().overrides.createTask).toEqual(["g i"]);
    expect(store().overrides.goToInbox).toEqual([]);

    store().resetShortcut("createTask");
    expect(store().overrides.createTask).toBeUndefined();
    expect(store().overrides.goToInbox).toEqual([]);

    store().resetAllShortcuts();
    expect(store().overrides).toEqual({});
  });
});

import { create } from "zustand";
import type { ShellTabIcon } from "./resolve-shell-tab";

export type ShellTab = {
  id: string;
  path: string;
  label: string;
  icon: ShellTabIcon;
  projectIcon?: string | null;
};

type ShellTabsState = {
  tabs: ShellTab[];
  activeTabId: string;
  syncActiveRoute: (next: Omit<ShellTab, "id">) => void;
  openTab: (next: Omit<ShellTab, "id">) => ShellTab;
  selectTab: (id: string) => ShellTab | undefined;
  closeTab: (id: string) => ShellTab | undefined;
};

let tabCounter = 1;

function nextTabId(): string {
  tabCounter += 1;
  return `tab-${tabCounter}`;
}

export const useShellTabsStore = create<ShellTabsState>((set, get) => ({
  tabs: [],
  activeTabId: "",

  syncActiveRoute: (next) => {
    set((state) => {
      if (state.tabs.length === 0) {
        const initial: ShellTab = { id: "tab-1", ...next };
        return { tabs: [initial], activeTabId: initial.id };
      }

      const activeIndex = state.tabs.findIndex(
        (tab) => tab.id === state.activeTabId,
      );
      const targetIndex = activeIndex >= 0 ? activeIndex : 0;
      const current = state.tabs[targetIndex];
      if (
        current &&
        current.path === next.path &&
        current.label === next.label &&
        current.icon === next.icon &&
        current.projectIcon === next.projectIcon
      ) {
        return state;
      }

      const tabs = state.tabs.map((tab, index) =>
        index === targetIndex ? { ...tab, ...next } : tab,
      );
      return {
        tabs,
        activeTabId: tabs[targetIndex]?.id ?? state.activeTabId,
      };
    });
  },

  openTab: (next) => {
    const created: ShellTab = { id: nextTabId(), ...next };
    set((state) => ({
      tabs: [...state.tabs, created],
      activeTabId: created.id,
    }));
    return created;
  },

  selectTab: (id) => {
    const target = get().tabs.find((tab) => tab.id === id);
    if (!target) return undefined;
    set({ activeTabId: target.id });
    return target;
  },

  closeTab: (id) => {
    const state = get();
    if (state.tabs.length <= 1) return undefined;
    const index = state.tabs.findIndex((tab) => tab.id === id);
    if (index === -1) return undefined;

    const remaining = state.tabs.filter((tab) => tab.id !== id);
    if (state.activeTabId !== id) {
      set({ tabs: remaining });
      return undefined;
    }

    const nextActive = remaining[Math.max(0, index - 1)] ?? remaining[0];
    set({
      tabs: remaining,
      activeTabId: nextActive?.id ?? "",
    });
    return nextActive;
  },
}));

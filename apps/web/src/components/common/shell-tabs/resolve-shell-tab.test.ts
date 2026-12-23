import { beforeEach, describe, expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { resolveShellTabMeta } from "./resolve-shell-tab";
import { useShellTabsStore } from "./shell-tabs-store";

const LABELS = {
  home: "首页",
  inbox: "收件箱",
  myTasks: "我的任务",
  projects: "项目",
  members: "成员",
  search: "搜索",
  invitations: "邀请",
  task: "任务",
};

const PROJECTS = [
  {
    id: "p2",
    name: "Nook UI Architecture",
    icon: "box",
  } as ProjectWithTasks,
];

describe("resolveShellTabMeta", () => {
  it("resolves workspace routes to localized labels and icons", () => {
    expect(
      resolveShellTabMeta({
        pathname: "/dashboard/workspace/ws-1/projects",
        projects: PROJECTS,
        labels: LABELS,
      }),
    ).toEqual({ label: "项目", icon: "projects" });

    expect(
      resolveShellTabMeta({
        pathname: "/dashboard/workspace/ws-1/inbox",
        projects: PROJECTS,
        labels: LABELS,
      }),
    ).toEqual({ label: "收件箱", icon: "inbox" });

    expect(
      resolveShellTabMeta({
        pathname: "/dashboard/workspace/ws-1/project/p2/board",
        projects: PROJECTS,
        labels: LABELS,
      }),
    ).toEqual({
      label: "Nook UI Architecture",
      icon: "project",
      projectIcon: "box",
    });
  });
});

describe("useShellTabsStore", () => {
  beforeEach(() => {
    useShellTabsStore.setState({ tabs: [], activeTabId: "" });
  });

  it("syncs active route, opens new tabs, and closes active tab cleanly", () => {
    const store = useShellTabsStore.getState();
    store.syncActiveRoute({
      path: "/dashboard/workspace/ws-1/projects",
      label: "项目",
      icon: "projects",
    });

    expect(useShellTabsStore.getState().tabs).toHaveLength(1);

    const created = store.openTab({
      path: "/dashboard/workspace/ws-1/inbox",
      label: "收件箱",
      icon: "inbox",
    });
    expect(useShellTabsStore.getState().tabs).toHaveLength(2);
    expect(useShellTabsStore.getState().activeTabId).toBe(created.id);

    const nextActive = store.closeTab(created.id);
    expect(nextActive?.path).toBe("/dashboard/workspace/ws-1/projects");
    expect(useShellTabsStore.getState().tabs).toHaveLength(1);
  });
});

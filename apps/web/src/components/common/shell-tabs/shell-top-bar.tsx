import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  Box,
  CircleCheck,
  FileText,
  House,
  Inbox,
  Mail,
  Plus,
  Puzzle,
  Search,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ProjectIcon } from "@/components/project-icon/project-icon";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { cn } from "@/lib/cn";
import { resolveShellTabMeta, type ShellTabIcon } from "./resolve-shell-tab";
import { useShellTabsStore } from "./shell-tabs-store";

function TabIcon({
  icon,
  projectIcon,
}: {
  icon: ShellTabIcon;
  projectIcon?: string | null;
}) {
  if ((icon === "project" || icon === "task") && projectIcon) {
    return (
      <ProjectIcon
        icon={projectIcon}
        className="size-3.5 shrink-0 text-muted-foreground"
      />
    );
  }

  switch (icon) {
    case "inbox":
      return <Inbox aria-hidden="true" className="size-3.5 shrink-0" />;
    case "my-tasks":
      return <CircleCheck aria-hidden="true" className="size-3.5 shrink-0" />;
    case "projects":
    case "project":
      return <Box aria-hidden="true" className="size-3.5 shrink-0" />;
    case "members":
      return <Users aria-hidden="true" className="size-3.5 shrink-0" />;
    case "search":
      return <Search aria-hidden="true" className="size-3.5 shrink-0" />;
    case "invitations":
      return <Mail aria-hidden="true" className="size-3.5 shrink-0" />;
    case "task":
      return <FileText aria-hidden="true" className="size-3.5 shrink-0" />;
    case "plugin":
      return <Puzzle aria-hidden="true" className="size-3.5 shrink-0" />;
    default:
      return <House aria-hidden="true" className="size-3.5 shrink-0" />;
  }
}

export function ShellTopBar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: workspace } = useActiveWorkspace();
  const { data: projects } = useGetProjects(
    { workspaceId: workspace?.id || "" },
    Boolean(workspace?.id),
  );

  const tabs = useShellTabsStore((state) => state.tabs);
  const activeTabId = useShellTabsStore((state) => state.activeTabId);
  const syncActiveRoute = useShellTabsStore((state) => state.syncActiveRoute);
  const openTab = useShellTabsStore((state) => state.openTab);
  const selectTab = useShellTabsStore((state) => state.selectTab);
  const closeTab = useShellTabsStore((state) => state.closeTab);

  const labels = useMemo(
    () => ({
      home: t("navigation:sidebar.home"),
      inbox: t("navigation:sidebar.inbox"),
      myTasks: t("navigation:sidebar.myTasks"),
      projects: t("navigation:sidebar.projects"),
      members: t("navigation:sidebar.members"),
      search: t("navigation:commandPalette.search"),
      invitations: t("navigation:sidebar.invitations"),
      task: t("tasks:title"),
    }),
    [t],
  );

  const currentPath = `${location.pathname}${location.searchStr ?? ""}`;

  useEffect(() => {
    const meta = resolveShellTabMeta({
      pathname: location.pathname,
      projects,
      labels,
    });
    syncActiveRoute({
      path: currentPath,
      label: meta.label,
      icon: meta.icon,
      projectIcon: meta.projectIcon,
    });
  }, [currentPath, labels, location.pathname, projects, syncActiveRoute]);

  const handleNewTab = () => {
    if (!workspace) return;
    const nextPath = `/dashboard/workspace/${workspace.id}/projects`;
    openTab({
      path: nextPath,
      label: labels.projects,
      icon: "projects",
    });
    navigate({ to: nextPath });
  };

  const handleSelectTab = (id: string) => {
    const target = selectTab(id);
    if (target && target.path !== currentPath) {
      navigate({ to: target.path });
    }
  };

  const handleCloseTab = (id: string) => {
    const nextActive = closeTab(id);
    if (nextActive && nextActive.path !== currentPath) {
      navigate({ to: nextActive.path });
    }
  };

  return (
    <div
      data-slot="shell-topbar"
      className="hidden h-10 shrink-0 items-center gap-1.5 pt-2 pb-1.5 pe-2 md:flex md:group-data-[sidebar-state=collapsed]/sidebar-wrapper:ps-2"
    >
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <SidebarTrigger className="hidden size-7 shrink-0 cursor-pointer rounded-md text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:group-data-[sidebar-state=collapsed]/sidebar-wrapper:inline-flex [&_svg]:size-3.5" />
          </TooltipTrigger>
          <TooltipContent>
            <p className="flex items-center gap-2 text-[10px]">
              {t("navigation:settingsLayout.toggleSidebar")}
              <ShortcutKeys id="toggleSidebar" />
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <div
        role="tablist"
        aria-label={t("navigation:sidebar.workspace")}
        className="flex min-w-0 items-center gap-1 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const canClose = tabs.length > 1;

          return (
            <div
              key={tab.id}
              className={cn(
                "group/tab relative flex h-7 max-w-52 shrink-0 items-center rounded-[8px] text-[12.5px] transition-colors",
                isActive
                  ? "min-w-36 border border-canvas-border bg-canvas font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-subtle",
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 ps-2.5 text-left outline-none",
                  canClose ? "pe-6" : "pe-2.5",
                )}
              >
                <span
                  className={cn(
                    "shrink-0",
                    isActive
                      ? "text-muted-foreground"
                      : "text-sidebar-foreground/75",
                  )}
                >
                  <TabIcon icon={tab.icon} projectIcon={tab.projectIcon} />
                </span>
                <span className="truncate">{tab.label}</span>
              </button>

              {canClose ? (
                <button
                  type="button"
                  aria-label={t("navigation:tabs.closeTab")}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleCloseTab(tab.id);
                  }}
                  className="absolute end-1 flex size-4.5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-focus-within/tab:opacity-100 group-hover/tab:opacity-100"
                >
                  <X aria-hidden="true" className="size-3" />
                </button>
              ) : null}
            </div>
          );
        })}

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={t("navigation:tabs.newTab")}
                onClick={handleNewTab}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-foreground"
              >
                <Plus aria-hidden="true" className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("navigation:tabs.newTab")}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}

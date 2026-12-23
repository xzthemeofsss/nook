import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  Box,
  ChevronRight,
  CircleCheck,
  House,
  Inbox,
  Mail,
  Puzzle,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { usePendingInvitations } from "@/hooks/queries/invitation/use-pending-invitations";
import useGetNotifications from "@/hooks/queries/notification/use-get-notifications";
import useGetAssignedTasks from "@/hooks/queries/task/use-get-assigned-tasks";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { cn } from "@/lib/cn";
import { usePlugins } from "@/lib/plugins/runtime/plugins-context";
import { selectContributions } from "@/lib/plugins/runtime/select-contributions";
import { usePluginLabel } from "@/lib/plugins/runtime/use-plugin-label";

type NavItem = {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: true }>;
  url: string;
  count?: number;
  emphasizeCount?: boolean;
};

function NavItemRow({
  item,
  isActive,
  onSelect,
}: {
  item: NavItem;
  isActive: boolean;
  onSelect: () => void;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={item.title}
        isActive={isActive}
        size="default"
        className="rounded-[8px] px-2 text-subtle hover:text-foreground [&_svg]:size-3.5 [&_svg]:text-sidebar-foreground hover:[&_svg]:text-foreground data-[active=true]:text-foreground data-[active=true]:[&_svg]:text-foreground"
        onClick={onSelect}
      >
        <item.icon aria-hidden />
        <span>{item.title}</span>
        {item.count ? (
          <span
            className={cn(
              "ms-auto shrink-0 pe-0.5 text-[11.5px] tabular-nums",
              item.emphasizeCount
                ? "font-medium text-subtle"
                : "font-normal text-sidebar-foreground/80",
            )}
          >
            {item.count > 99 ? "99+" : item.count}
          </span>
        ) : null}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function NavMain() {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const navigate = useNavigate();
  const pathname = useLocation({
    select: (location) => location.pathname.replace(/\/+$/, ""),
  });
  const { data: invitations = [] } = usePendingInvitations();
  const { data: notifications = [] } = useGetNotifications(workspace?.id);
  const { data: assignedTasks } = useGetAssignedTasks(workspace?.id, true);

  const { plugins, workspaceId: pluginWorkspaceId } = usePlugins();
  const pluginLabel = usePluginLabel();

  if (!workspace) return null;

  const homeUrl = `/dashboard/workspace/${workspace.id}`;
  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  const personalItems: NavItem[] = [
    {
      title: t("navigation:sidebar.inbox"),
      icon: Inbox,
      url: `${homeUrl}/inbox`,
      count: unreadCount,
      emphasizeCount: true,
    },
    {
      title: t("navigation:sidebar.myTasks"),
      icon: CircleCheck,
      url: `${homeUrl}/my-tasks`,
      count: assignedTasks?.total,
    },
    { title: t("navigation:sidebar.home"), icon: House, url: homeUrl },
  ];

  const workspaceItems: NavItem[] = [
    {
      title: t("navigation:sidebar.projects"),
      icon: Box,
      url: `${homeUrl}/projects`,
    },
    {
      title: t("navigation:sidebar.members"),
      icon: Users,
      url: `${homeUrl}/members`,
    },
    ...(pluginWorkspaceId === workspace.id
      ? selectContributions(plugins, "pages").map(({ scope, item }) => ({
          title: pluginLabel(scope.id, item.title),
          icon: item.icon ?? Puzzle,
          url: `/dashboard/workspace/${workspace.id}/plugin/${encodeURIComponent(scope.id)}/${encodeURIComponent(item.id)}`,
        }))
      : []),
  ];

  // Invitations to other workspaces only matter while one is waiting.
  if (invitations.length > 0) {
    workspaceItems.push({
      title: t("navigation:sidebar.invitations"),
      icon: Mail,
      url: "/dashboard/invitations",
      count: invitations.length,
      emphasizeCount: true,
    });
  }

  return (
    <>
      <SidebarGroup className="gap-1 px-1 py-0">
        <SidebarGroupContent>
          <SidebarMenu className="gap-px">
            {personalItems.map((item) => (
              <NavItemRow
                key={item.url}
                item={item}
                isActive={pathname === item.url}
                onSelect={() => navigate({ to: item.url })}
              />
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      <Collapsible defaultOpen className="group/collapsible">
        <SidebarGroup className="gap-0.5 px-1 pt-3.5 pb-0">
          <CollapsibleTrigger
            className="data-panel-open:[&_svg]:rotate-90"
            render={
              <SidebarGroupLabel className="h-7 cursor-pointer justify-start gap-1 rounded-[6px] px-2 text-xs font-medium text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-subtle" />
            }
          >
            <span>{t("navigation:sidebar.workspace")}</span>
            <ChevronRight className="size-3 text-sidebar-foreground/60 transition-transform duration-150" />
          </CollapsibleTrigger>
          <CollapsiblePanel className="-m-0.5 p-0.5">
            <SidebarGroupContent>
              <SidebarMenu className="gap-px">
                {workspaceItems.map((item) => (
                  <NavItemRow
                    key={item.url}
                    item={item}
                    isActive={pathname === item.url}
                    onSelect={() => navigate({ to: item.url })}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsiblePanel>
        </SidebarGroup>
      </Collapsible>
    </>
  );
}

import { Link } from "@tanstack/react-router";
import type { SettingsNavGroup as SettingsNavGroupModel } from "@/components/settings/nav/types";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type SettingsNavGroupProps = {
  group: SettingsNavGroupModel;
  pathname: string;
};

export function SettingsNavGroup({ group, pathname }: SettingsNavGroupProps) {
  if (!group.links.length) return null;
  return (
    <SidebarGroup className="gap-px px-1 py-2">
      <SidebarGroupLabel className="h-7 truncate text-sidebar-foreground">
        {group.label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-px">
          {group.links.map((link) => (
            <SidebarMenuItem key={link.id}>
              <SidebarMenuButton
                isActive={pathname === link.to}
                className="h-7 gap-1.5 text-[13px]"
                render={<Link to={link.to} />}
              >
                <link.icon aria-hidden="true" />
                <span>{link.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

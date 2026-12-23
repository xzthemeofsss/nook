import { useLocation } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { getSettingsBreadcrumb } from "@/components/settings/nav/get-settings-breadcrumb";
import { SettingsSidebar } from "@/components/settings/nav/settings-sidebar";
import { useLeaveSettings } from "@/components/settings/nav/use-leave-settings";
import { useLeaveSettingsOnEscape } from "@/components/settings/nav/use-leave-settings-on-escape";
import { useSettingsNav } from "@/components/settings/nav/use-settings-nav";
import { SettingsHeader } from "@/components/settings/settings-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useUserPreferencesStore } from "@/store/user-preferences";

type SettingsShellProps = {
  children: ReactNode;
};

export function SettingsShell({ children }: SettingsShellProps) {
  const { sidebarDefaultOpen } = useUserPreferencesStore();
  const nav = useSettingsNav();
  const pathname = useLocation({ select: (location) => location.pathname });
  const leave = useLeaveSettings();

  useLeaveSettingsOnEscape(leave);

  return (
    <div className="flex h-svh w-full overflow-hidden bg-sidebar">
      <SidebarProvider
        defaultOpen={sidebarDefaultOpen}
        className="h-svh min-h-0 overflow-hidden"
        style={
          {
            "--sidebar-width": "var(--shell-sidebar-width)",
          } as CSSProperties
        }
      >
        <SettingsSidebar nav={nav} onLeave={leave} />
        <SidebarInset className="overflow-hidden">
          <SettingsHeader breadcrumb={getSettingsBreadcrumb(nav, pathname)} />
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable_both-edges]">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

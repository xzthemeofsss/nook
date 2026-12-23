import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";

type SettingsSidebarHeaderProps = {
  onLeave: (() => void) | undefined;
};

export function SettingsSidebarHeader({ onLeave }: SettingsSidebarHeaderProps) {
  const { t } = useTranslation();

  return (
    <SidebarHeader className="flex-row items-center gap-1 px-1 pt-2 pb-1">
      <SidebarMenu className="min-w-0 flex-1">
        <SidebarMenuItem>
          <SidebarMenuButton
            className="h-7 ps-1.5 text-[13px] font-medium text-sidebar-accent-foreground"
            disabled={!onLeave}
            onClick={onLeave}
            aria-label={t("navigation:page.backToWorkspace")}
            title={t("navigation:page.backToWorkspace")}
          >
            <ChevronLeft aria-hidden="true" className="size-3.5" />
            <span className="min-w-0 flex-1 truncate">
              {t("navigation:page.backToWorkspace")}
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <SidebarTrigger
        className="hidden shrink-0 rounded-md text-sidebar-foreground/65 opacity-60 transition-opacity hover:opacity-100 md:inline-flex sm:size-7"
        aria-label={t("navigation:settingsLayout.toggleSidebar")}
      />
    </SidebarHeader>
  );
}

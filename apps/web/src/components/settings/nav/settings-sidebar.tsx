import { useLocation } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { filterSettingsNav } from "./filter-settings-nav";
import { normalizeSettingsPath } from "@/components/settings/nav/get-settings-breadcrumb";
import { SettingsNavGroup } from "@/components/settings/nav/settings-nav-group";
import { SettingsNavProjects } from "@/components/settings/nav/settings-nav-projects";
import { SettingsSidebarHeader } from "@/components/settings/nav/settings-sidebar-header";
import type { SettingsNav } from "@/components/settings/nav/types";
import { Sidebar, SidebarContent, useSidebar } from "@/components/ui/sidebar";

type SettingsSidebarProps = {
  nav: SettingsNav;
  onLeave: (() => void) | undefined;
};

export function SettingsSidebar({ nav, onLeave }: SettingsSidebarProps) {
  const pathname = useLocation({
    select: (location) => normalizeSettingsPath(location.pathname),
  });
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const visible = filterSettingsNav(nav, query);
  const empty =
    !visible.account.links.length &&
    !visible.workspace.links.length &&
    !visible.projects.length &&
    !visible.admin?.links.length;
  const { setOpenMobile } = useSidebar();

  useEffect(() => {
    if (pathname) {
      setOpenMobile(false);
      setQuery("");
    }
  }, [pathname, setOpenMobile]);

  return (
    <Sidebar collapsible="offcanvas" variant="inset" className="border-none">
      <SettingsSidebarHeader onLeave={onLeave} />
      <div className="relative mx-2 mt-0.5 mb-2 flex items-center">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-2.5 z-10 size-3.5 text-muted-foreground/80"
        />
        <Input
          type="search"
          size="sm"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t("navigation:commandPalette.search")}
          placeholder={t("navigation:commandPalette.search")}
          className="rounded-[6px] border-border/70 bg-canvas/75 shadow-none [&_[data-slot=input]]:h-7 [&_[data-slot=input]]:ps-7.5 [&_[data-slot=input]]:text-[12.5px]"
        />
      </div>
      <SidebarContent className="gap-0 pb-2">
        {empty && (
          <p role="status" className="px-3 py-4 text-xs text-muted-foreground">
            {t("workspace:search.noResultsTitle")}
          </p>
        )}
        <SettingsNavGroup group={visible.account} pathname={pathname} />
        <SettingsNavGroup group={visible.workspace} pathname={pathname} />
        <SettingsNavProjects
          projects={visible.projects}
          searching={!!query.trim()}
          pathname={pathname}
        />
        {visible.admin ? (
          <SettingsNavGroup group={visible.admin} pathname={pathname} />
        ) : null}
      </SidebarContent>
    </Sidebar>
  );
}

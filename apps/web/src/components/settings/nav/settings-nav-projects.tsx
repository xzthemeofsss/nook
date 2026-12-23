import { useTranslation } from "react-i18next";
import { SettingsNavProject } from "@/components/settings/nav/settings-nav-project";
import type { SettingsNavProject as SettingsNavProjectModel } from "@/components/settings/nav/types";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar";

type SettingsNavProjectsProps = {
  projects: SettingsNavProjectModel[];
  pathname: string;
  searching?: boolean;
};

export function SettingsNavProjects({
  projects,
  pathname,
  searching,
}: SettingsNavProjectsProps) {
  const { t } = useTranslation();

  if (projects.length === 0) return null;

  return (
    <SidebarGroup className="gap-px px-1 py-2">
      <SidebarGroupLabel className="h-7 text-sidebar-foreground">
        {t("navigation:sidebar.projects")}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-px">
          {projects.map((project) => (
            <SettingsNavProject
              key={`${project.id}-${searching}`}
              defaultOpen={searching}
              project={project}
              pathname={pathname}
            />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

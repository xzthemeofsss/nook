import { useLocation, useNavigate } from "@tanstack/react-router";
import { type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import MobileProjectNav from "@/components/common/header/mobile-project-nav";
import ProjectCrumbSelect from "@/components/common/header/project-crumb-select";
import WorkspaceCrumbSelect from "@/components/common/header/workspace-crumb-select";
import Layout from "@/components/common/layout";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import { PageToolbar } from "@/components/common/page-chrome/page-toolbar";
import {
  type ViewPillTabOption,
  ViewPillTabs,
} from "@/components/common/page-chrome/view-pill-tabs";
import { PluginIcon } from "@/components/plugins/plugin-icon";
import {
  type BoardLayout,
  type ProjectRoute,
  type ProjectView,
  PROJECT_VIEWS,
  resolveProjectView,
} from "@/components/project/views/project-views";
import { useGoToProjectView } from "@/components/project/views/use-go-to-project-view";
import { useProjectViewShortcuts } from "@/components/project/views/use-project-view-shortcuts";
import { viewLocation } from "@/components/project/views/view-location";
import CreateProjectModal from "@/components/shared/modals/create-project-modal";
import { TooltipProvider } from "@/components/ui/tooltip";
import useGetProject from "@/hooks/queries/project/use-get-project";
import { useProjectWebSocket } from "@/hooks/use-project-websocket";
import { cn } from "@/lib/cn";
import { pluginLayoutId } from "@/lib/plugins/plugin-layout-id";
import { usePluginViewShortcuts } from "@/lib/plugins/runtime/use-plugin-view-shortcuts";
import { useProjectPluginViews } from "@/lib/plugins/runtime/use-project-plugin-views";
import { getProjectUnavailableReason } from "@/lib/project-unavailable-reason";
import { useBackgroundStore } from "@/store/background";
import { useUserPreferencesStore } from "@/store/user-preferences";
import ProjectUnavailable from "./project-unavailable";

type ProjectLayoutProps = {
  projectId: string;
  workspaceId: string;
  headerActions?: ReactNode;
  toolbar?: ReactNode;
  summary?: ReactNode;
  filterBar?: ReactNode;
  children: ReactNode;
  activeView?: ProjectRoute;
  boardLayout?: BoardLayout;
};

export default function ProjectLayout({
  projectId,
  workspaceId,
  headerActions,
  toolbar,
  summary,
  filterBar,
  children,
  activeView,
  boardLayout,
}: ProjectLayoutProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: project, error: projectError } = useGetProject({
    id: projectId,
    workspaceId,
  });
  const unavailableReason = getProjectUnavailableReason(projectError);
  const [isCreateProjectModalOpen, setIsCreateProjectModalOpen] =
    useState(false);
  const { background } = useBackgroundStore();
  const viewMode = useUserPreferencesStore((state) => state.viewMode);
  const pluginViews = useProjectPluginViews(workspaceId, projectId);

  useProjectWebSocket(unavailableReason ? "" : projectId);

  const resolvedRoute: ProjectRoute =
    activeView ??
    (location.pathname.includes("/calendar") ? "calendar" : "board");
  const currentView = resolveProjectView(
    resolvedRoute,
    boardLayout ?? viewMode,
  );
  const showViews = !unavailableReason;

  const goToView = useGoToProjectView({
    workspaceId,
    projectId,
    currentRoute: resolvedRoute,
  });
  useProjectViewShortcuts(goToView, currentView, showViews);
  usePluginViewShortcuts(
    pluginViews,
    (view) => goToView(pluginLayoutId(view)),
    showViews,
  );

  const viewTabs = useMemo<ReadonlyArray<ViewPillTabOption<ProjectView>>>(
    () => [
      ...PROJECT_VIEWS.map(({ id, labelKey, icon: Icon }) => ({
        value: id,
        label: t(labelKey),
        icon: <Icon />,
      })),
      ...pluginViews.map((view) => ({
        value: pluginLayoutId(view),
        label: view.title,
        icon: <PluginIcon icon={view.icon} className="size-3.5" />,
      })),
    ],
    [pluginViews, t],
  );

  const handleProjectSwitch = (nextProjectId: string) => {
    navigate(viewLocation(resolvedRoute, workspaceId, nextProjectId));
  };

  return (
    <>
      <PageHeader
        className={cn({
          "bg-background/85 backdrop-blur-sm": !!background,
        })}
        actions={unavailableReason ? null : headerActions}
      >
        <div className="hidden min-w-0 items-center gap-1 md:flex">
          <WorkspaceCrumbSelect />
          <span className="text-muted-foreground/50 text-xs">/</span>
          <ProjectCrumbSelect
            workspaceId={workspaceId}
            projectId={projectId}
            projectName={project?.name}
            projectIcon={project?.icon}
            onSelectProject={handleProjectSwitch}
            onAddProject={() => setIsCreateProjectModalOpen(true)}
          />
        </div>

        <div className="min-w-0 md:hidden">
          <MobileProjectNav
            workspaceId={workspaceId}
            projectId={projectId}
            projectName={project?.name}
            onSelectProject={handleProjectSwitch}
            onAddProject={() => setIsCreateProjectModalOpen(true)}
          />
        </div>
      </PageHeader>

      {unavailableReason ? null : (
        <TooltipProvider>
          <PageToolbar
            className={cn({
              "bg-background/80 backdrop-blur-sm": !!background,
            })}
            right={toolbar}
          >
            <ViewPillTabs
              ariaLabel={t("tasks:display.layout")}
              value={currentView}
              onChange={goToView}
              options={viewTabs}
              className="flex-1 sm:flex-initial"
            />
            {summary ? (
              <>
                <span
                  aria-hidden="true"
                  className="hidden h-3.5 w-px shrink-0 bg-border/80 sm:block"
                />
                <div className="min-w-0 truncate max-sm:max-w-[32%]">
                  {summary}
                </div>
              </>
            ) : null}
          </PageToolbar>
          <div
            className={cn({
              "bg-background/80 backdrop-blur-sm": !!background,
            })}
          >
            {filterBar}
          </div>
        </TooltipProvider>
      )}

      <Layout.Content className="overflow-hidden">
        {unavailableReason ? (
          <ProjectUnavailable
            reason={unavailableReason}
            workspaceId={workspaceId}
          />
        ) : (
          children
        )}
      </Layout.Content>

      <CreateProjectModal
        open={isCreateProjectModalOpen}
        onClose={() => setIsCreateProjectModalOpen(false)}
      />
    </>
  );
}

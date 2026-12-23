import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft, PanelRight } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import TaskCrumbSelect from "@/components/common/header/task-crumb-select";
import Layout from "@/components/common/layout";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import { ProjectIcon } from "@/components/project-icon/project-icon";
import { shouldLeaveOnEscape } from "@/components/settings/nav/should-leave-on-escape";
import { toolbarIconButtonClass } from "@/components/project/toolbar/toolbar-icon-button-class";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useGetTask from "@/hooks/queries/task/use-get-task";
import { useProjectWebSocket } from "@/hooks/use-project-websocket";
import { cn } from "@/lib/cn";
import { getProjectUnavailableReason } from "@/lib/project-unavailable-reason";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import ProjectUnavailable from "./project-unavailable";

type TaskLayoutProps = {
  taskId: string;
  projectId: string;
  workspaceId: string;
  headerActions?: ReactNode;
  children: ReactNode;
  rail?: ReactNode;
};

export default function TaskLayout({
  taskId,
  projectId,
  workspaceId,
  headerActions,
  children,
  rail,
}: TaskLayoutProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { data: project, error: projectError } = useGetProject({
    id: projectId,
    workspaceId,
  });
  const { data: task } = useGetTask(taskId);
  const unavailableReason = getProjectUnavailableReason(projectError);
  const [railVisible, setRailVisible] = useState(true);

  useProjectWebSocket(unavailableReason ? "" : projectId);
  useShortcut(
    "toggleTaskDetails",
    () => setRailVisible((visible) => !visible),
    {
      enabled: !unavailableReason && Boolean(rail),
    },
  );

  const taskLabel =
    project?.slug && task?.number != null
      ? `${project.slug}-${task.number}`
      : t("tasks:common.selectTask");

  const handleBack = useCallback(() => {
    if (canGoBack) {
      router.history.back();
      return;
    }
    navigate({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
      params: { workspaceId, projectId },
    });
  }, [canGoBack, navigate, projectId, router, workspaceId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (shouldLeaveOnEscape(event, document)) handleBack();
    };

    // Capture runs before overlays handle Escape, while they are still open.
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [handleBack]);

  const handleTaskSwitch = (nextTaskId: string) => {
    navigate({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
      params: { workspaceId, projectId, taskId: nextTaskId },
    });
  };

  return (
    <div
      data-task-view
      className="relative flex min-h-0 flex-1 flex-col bg-canvas"
    >
      <PageHeader
        actions={
          unavailableReason ? null : (
            <div className="flex items-center gap-1.5">
              {headerActions}
              {rail ? (
                <>
                  <div
                    aria-hidden="true"
                    className="mx-0.5 hidden h-3.5 w-px shrink-0 bg-border/80 lg:block"
                  />
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t(
                            "navigation:shortcuts.items.toggleTaskDetails",
                          )}
                          aria-pressed={railVisible}
                          onClick={() => setRailVisible((visible) => !visible)}
                          className={cn(
                            toolbarIconButtonClass,
                            "hidden lg:inline-flex",
                            railVisible && "bg-accent text-foreground",
                          )}
                        >
                          <PanelRight aria-hidden="true" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="flex items-center gap-2 text-[10px]">
                          {t("navigation:shortcuts.items.toggleTaskDetails")}
                          <ShortcutKeys id="toggleTaskDetails" />
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </>
              ) : null}
            </div>
          )
        }
      >
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleBack}
                aria-label={t("navigation:settingsLayout.back")}
                className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="flex items-center gap-2 text-[10px]">
                {t("navigation:settingsLayout.back")}
                <ShortcutKeys id="back" />
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              navigate({
                to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
                params: { workspaceId, projectId },
              })
            }
            className="inline-flex min-w-0 max-w-44 items-center gap-1.5 text-left text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ProjectIcon
              icon={project?.icon}
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <span className="truncate">
              {project?.name || t("navigation:sidebar.projects")}
            </span>
          </button>
          <span className="text-muted-foreground/50 text-xs">/</span>
          <TaskCrumbSelect
            projectId={projectId}
            taskId={taskId}
            taskLabel={taskLabel}
            onSelectTask={handleTaskSwitch}
          />
        </div>
      </PageHeader>

      <div className="flex min-h-0 flex-1">
        <Layout.Content className="min-w-0 overflow-hidden">
          {unavailableReason ? (
            <ProjectUnavailable
              reason={unavailableReason}
              workspaceId={workspaceId}
            />
          ) : (
            <div className="h-full min-h-0 overflow-y-auto overscroll-y-contain">
              {children}
            </div>
          )}
        </Layout.Content>
        {rail && !unavailableReason && railVisible ? (
          <div className="hidden shrink-0 lg:flex lg:overflow-y-auto lg:overscroll-contain">
            {rail}
          </div>
        ) : null}
      </div>
    </div>
  );
}

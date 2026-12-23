import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TrialExpiredCallout } from "@/components/billing/trial-expired-callout";
import WorkspaceLayout from "@/components/common/workspace-layout";
import { ActivityFeed } from "@/components/home/activity-feed";
import { getDayPart } from "@/components/home/day-part";
import { HomeProjects } from "@/components/home/home-projects";
import { UpNext } from "@/components/home/up-next";
import { WeekStrip } from "@/components/home/week-strip";
import PageTitle from "@/components/page-title";
import CreateProjectModal from "@/components/shared/modals/create-project-modal";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import { Button } from "@/components/ui/button";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useGetAssignedTasks from "@/hooks/queries/task/use-get-assigned-tasks";
import { useLocalDay } from "@/hooks/use-local-day";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const day = useLocalDay();
  const { workspaceId } = Route.useParams();
  const {
    data: assigned,
    isLoading,
    isError,
  } = useGetAssignedTasks(workspaceId);
  const { data: projects } = useGetProjects({ workspaceId }, true);
  const { canCreateTasks, canCreateProjects } = useWorkspacePermission();
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const needsProjectFirst = projects?.length === 0 && canCreateProjects();
  const openCreateProject = canCreateProjects()
    ? () => setIsCreateProjectOpen(true)
    : undefined;

  const greetings = {
    morning: t("workspace:home.greeting.morning"),
    afternoon: t("workspace:home.greeting.afternoon"),
    evening: t("workspace:home.greeting.evening"),
  };

  return (
    <>
      <PageTitle title={t("workspace:home.pageTitle")} />
      <WorkspaceLayout title={t("workspace:home.pageTitle")}>
        <div className="h-full overflow-y-auto">
          <TrialExpiredCallout workspaceId={workspaceId} className="m-4" />
          <div className="flex w-full flex-col gap-5 px-(--data-gutter) py-5">
            <header className="flex items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="font-medium text-xs text-muted-foreground">
                  {formatDate(new Date(day), {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
                <h1 className="font-semibold text-[20px] leading-7 text-foreground tracking-tight">
                  {greetings[getDayPart()]}
                </h1>
              </div>
              {canCreateTasks() && (
                <Button
                  size="sm"
                  className="h-7 gap-1.5 rounded-[6px] px-2.5 text-xs [&_svg]:size-3.5"
                  onClick={() =>
                    needsProjectFirst
                      ? setIsCreateProjectOpen(true)
                      : setIsCreateTaskOpen(true)
                  }
                >
                  <Plus />
                  {t("workspace:home.newTask")}
                </Button>
              )}
            </header>

            <WeekStrip
              tasks={assigned?.tasks ?? []}
              workspaceId={workspaceId}
            />

            {assigned && assigned.total > assigned.tasks.length && (
              <p className="text-muted-foreground text-xs">
                {t("workspace:home.week.truncated", {
                  shown: assigned.tasks.length,
                  total: assigned.total,
                })}
              </p>
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_18.5rem]">
              <div className="flex min-w-0 flex-col gap-7">
                <UpNext
                  tasks={assigned?.tasks}
                  total={assigned?.total ?? 0}
                  isLoading={isLoading}
                  isError={isError}
                  workspaceId={workspaceId}
                />
                <HomeProjects
                  workspaceId={workspaceId}
                  onCreateProject={openCreateProject}
                />
              </div>
              <ActivityFeed workspaceId={workspaceId} />
            </div>
          </div>
        </div>
      </WorkspaceLayout>

      <CreateTaskModal
        open={isCreateTaskOpen}
        onClose={() => setIsCreateTaskOpen(false)}
      />
      <CreateProjectModal
        open={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
      />
    </>
  );
}

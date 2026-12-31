import { ArrowRight, CheckCheck, Inbox, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TrialExpiredCallout } from "@/components/billing/trial-expired-callout";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import { ViewPillTabs } from "@/components/common/page-chrome/view-pill-tabs";
import { ActivityFeed } from "@/components/home/activity-feed";
import { getDayPart } from "@/components/home/day-part";
import { HomeProjects } from "@/components/home/home-projects";
import { UpNext } from "@/components/home/up-next";
import { WeekStrip } from "@/components/home/week-strip";
import CreateProjectModal from "@/components/shared/modals/create-project-modal";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { WorkspaceT3CodeRunItem } from "@/fetchers/t3-code-integration/types";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import useClearNotifications from "@/hooks/mutations/notification/use-clear-notifications";
import useMarkAllNotificationsAsRead from "@/hooks/mutations/notification/use-mark-all-notifications-as-read";
import useMarkNotificationAsRead from "@/hooks/mutations/notification/use-mark-notification-as-read";
import useGetNotifications from "@/hooks/queries/notification/use-get-notifications";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import { useWorkspaceT3CodeLinks } from "@/hooks/queries/t3-code-integration/use-workspace-t3-code-links";
import useGetAssignedTasks from "@/hooks/queries/task/use-get-assigned-tasks";
import { useLocalDay } from "@/hooks/use-local-day";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { Notification } from "@/types/notification";
import { InboxAgentDetail } from "./inbox-agent-detail";
import { InboxDetail } from "./inbox-detail";
import { InboxList, type InboxTab } from "./inbox-list";
import { InboxMyTaskDetail } from "./inbox-my-task-detail";

export type WorkspaceHubTab = "overview" | InboxTab;

type HubSelection =
  | { kind: "notification"; id: string }
  | { kind: "agent"; id: string }
  | { kind: "task"; id: string }
  | undefined;

type WorkspaceHubProps = {
  workspaceId: string;
  initialTab?: WorkspaceHubTab;
};

export function WorkspaceHub({
  workspaceId,
  initialTab = "overview",
}: WorkspaceHubProps) {
  const { t } = useTranslation();
  const day = useLocalDay();
  const {
    data: notificationsData,
    isPending: notificationsPending,
    isError: notificationsError,
    refetch: refetchNotifications,
  } = useGetNotifications(workspaceId);
  const [selectedMachine, setSelectedMachine] = useState("");
  const { data: agentRuns } = useWorkspaceT3CodeLinks(workspaceId, {
    machine: selectedMachine || undefined,
  });
  const {
    data: assignedTasks,
    isLoading: assignedLoading,
    isError: assignedError,
  } = useGetAssignedTasks(workspaceId);
  const { data: projects } = useGetProjects({ workspaceId }, true);
  const { canCreateTasks, canCreateProjects } = useWorkspacePermission();
  const { mutate: markAsRead } = useMarkNotificationAsRead();
  const { mutate: markAllAsRead } = useMarkAllNotificationsAsRead(workspaceId);
  const { mutate: clearAll } = useClearNotifications(workspaceId);

  const [selection, setSelection] = useState<HubSelection>(undefined);
  const [activeTab, setActiveTab] = useState<WorkspaceHubTab>(initialTab);
  const [wentBack, setWentBack] = useState(false);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);

  const notifications = notificationsData ?? [];
  const runs = agentRuns?.items ?? [];
  const tasks = assignedTasks?.tasks ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const needsAttention = agentRuns?.summary.needsAttention ?? 0;
  const needsProjectFirst = projects?.length === 0 && canCreateProjects();

  const selectedNotification =
    selection?.kind === "notification"
      ? notifications.find((n) => n.id === selection.id)
      : undefined;
  const selectedRun =
    selection?.kind === "agent"
      ? runs.find((run) => run.id === selection.id)
      : undefined;
  const selectedTask =
    selection?.kind === "task"
      ? tasks.find((task) => task.id === selection.id)
      : undefined;
  const hasSelection = Boolean(
    selectedNotification || selectedRun || selectedTask,
  );

  const handleSelectNotification = (notification: Notification) => {
    setSelection({ kind: "notification", id: notification.id });
    if (!notification.isRead) markAsRead(notification.id);
  };

  const handleSelectRun = (run: WorkspaceT3CodeRunItem) => {
    setSelection({ kind: "agent", id: run.id });
  };

  const handleSelectTask = (task: AssignedTask) => {
    setSelection({ kind: "task", id: task.id });
  };

  const handleTabChange = (nextTab: WorkspaceHubTab) => {
    setActiveTab(nextTab);
    setSelection(undefined);
  };

  const handleBack = () => {
    setWentBack(true);
    setSelection(undefined);
  };

  const openCreateModal = () => {
    if (needsProjectFirst) {
      setIsCreateProjectOpen(true);
    } else {
      setIsCreateTaskOpen(true);
    }
  };

  const openCreateProject = canCreateProjects()
    ? () => setIsCreateProjectOpen(true)
    : undefined;

  const greetings = {
    morning: t("workspace:home.greeting.morning"),
    afternoon: t("workspace:home.greeting.afternoon"),
    evening: t("workspace:home.greeting.evening"),
  };

  const tabs: Array<{
    value: WorkspaceHubTab;
    label: string;
    count?: number;
  }> = [
    { value: "overview", label: t("notifications:inbox.filters.overview") },
    {
      value: "agent",
      label: t("notifications:inbox.filters.agent"),
      count: needsAttention || undefined,
    },
    {
      value: "tasks",
      label: t("navigation:sidebar.myTasks"),
      count: assignedTasks?.total || undefined,
    },
    {
      value: "notifications",
      label: t("notifications:inbox.filters.notifications"),
      count: unreadCount || undefined,
    },
  ];

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col bg-canvas">
        <PageHeader>
          <h1 className="truncate text-[13px] font-medium">
            {t("navigation:sidebar.home")}
          </h1>
          {canCreateTasks() && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={openCreateModal}
              className="ms-auto h-6 gap-1 rounded-[6px] px-2 text-xs text-muted-foreground hover:text-foreground [&_svg]:size-3.5"
            >
              <Plus aria-hidden="true" />
              <span>{t("workspace:home.newTask")}</span>
            </Button>
          )}
        </PageHeader>

        <div className="flex min-h-(--toolbar-height) shrink-0 items-center justify-between gap-2 border-b border-border/75 px-(--data-gutter) py-1.5">
          <ViewPillTabs
            ariaLabel={t("notifications:inbox.filters.label")}
            options={tabs}
            value={activeTab}
            onChange={handleTabChange}
          />

          {activeTab === "agent" &&
          agentRuns &&
          agentRuns.machines.length > 1 ? (
            <select
              aria-label={t("notifications:inbox.agent.filterByMachine")}
              value={selectedMachine}
              onChange={(event) => setSelectedMachine(event.target.value)}
              className="ms-auto h-6 max-w-32 rounded-md border border-border/75 bg-background px-2 text-[11.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">
                {t("notifications:inbox.agent.allMachines")}
              </option>
              {agentRuns.machines.map((machine) => (
                <option key={machine} value={machine}>
                  {machine}
                </option>
              ))}
            </select>
          ) : activeTab === "notifications" ? (
            <div className="ms-auto flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={unreadCount === 0}
                onClick={() => markAllAsRead()}
                className="rounded-md text-muted-foreground any-pointer-coarse:size-11"
                title={t("common:actions.markAllRead")}
              >
                <CheckCheck />
                <span className="sr-only">
                  {t("common:actions.markAllRead")}
                </span>
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={notifications.length === 0}
                onClick={() => setShowClearDialog(true)}
                className="rounded-md text-muted-foreground any-pointer-coarse:size-11"
                title={t("notifications:clearAll")}
              >
                <Trash2 />
                <span className="sr-only">{t("notifications:clearAll")}</span>
              </Button>
            </div>
          ) : null}
        </div>

        {activeTab === "overview" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <TrialExpiredCallout workspaceId={workspaceId} className="m-4" />
            <div className="flex w-full flex-col gap-5 px-(--data-gutter) py-5">
              <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <p className="font-medium text-xs text-muted-foreground">
                    {formatDate(new Date(day), {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  <h2 className="font-semibold text-[20px] leading-7 text-foreground tracking-tight">
                    {greetings[getDayPart()]}
                  </h2>
                </div>
                {needsAttention > 0 && (
                  <button
                    type="button"
                    onClick={() => handleTabChange("agent")}
                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-amber-500"
                    />
                    <span>
                      {t("notifications:inbox.agent.needsYou")} ·{" "}
                      {needsAttention}
                    </span>
                    <ArrowRight aria-hidden="true" className="size-3" />
                  </button>
                )}
              </header>

              <WeekStrip tasks={tasks} workspaceId={workspaceId} />

              {assignedTasks && assignedTasks.total > tasks.length && (
                <p className="text-muted-foreground text-xs">
                  {t("workspace:home.week.truncated", {
                    shown: tasks.length,
                    total: assignedTasks.total,
                  })}
                </p>
              )}

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_18.5rem]">
                <div className="flex min-w-0 flex-col gap-7">
                  <UpNext
                    tasks={assignedTasks?.tasks}
                    total={assignedTasks?.total ?? 0}
                    isLoading={assignedLoading}
                    isError={assignedError}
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
        ) : (
          <div className="relative flex min-h-0 flex-1">
            {/* One pane at a time below lg: the list, or the opened item. */}
            <div
              className={cn(
                "flex w-full shrink-0 flex-col border-border/80 lg:flex lg:w-[min(25rem,45%)] lg:border-e",
                hasSelection && "hidden",
                wentBack &&
                  "max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:-translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
              )}
            >
              {notificationsPending && activeTab === "notifications" ? (
                <p role="status" className="p-5 text-muted-foreground text-sm">
                  {t("common:empty.loading")}
                </p>
              ) : notificationsError &&
                !notificationsData &&
                activeTab === "notifications" ? (
                <div className="flex flex-col items-start gap-3 p-5">
                  <p role="alert" className="text-muted-foreground text-sm">
                    {t("notifications:inbox.loadError")}
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => void refetchNotifications()}
                  >
                    {t("common:error.tryAgain")}
                  </Button>
                </div>
              ) : (
                <InboxList
                  hideToolbar
                  workspaceId={workspaceId}
                  notifications={notifications}
                  selectedId={selectedNotification?.id}
                  onSelect={handleSelectNotification}
                  agentRuns={agentRuns}
                  selectedRunId={selectedRun?.id}
                  onSelectRun={handleSelectRun}
                  selectedMachine={selectedMachine}
                  onSelectMachine={setSelectedMachine}
                  assignedTasks={assignedTasks}
                  assignedLoading={assignedLoading}
                  assignedError={assignedError}
                  selectedTaskId={selectedTask?.id}
                  onSelectTask={handleSelectTask}
                  activeTab={activeTab}
                  onTabChange={handleTabChange}
                />
              )}
            </div>
            <div
              className={cn(
                "min-w-0 flex-1 max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
                !hasSelection && "hidden lg:block",
              )}
            >
              {selectedNotification ? (
                <InboxDetail
                  notification={selectedNotification}
                  workspaceId={workspaceId}
                  onBack={handleBack}
                />
              ) : selectedRun ? (
                <InboxAgentDetail
                  run={selectedRun}
                  workspaceId={workspaceId}
                  onBack={handleBack}
                />
              ) : selectedTask ? (
                <InboxMyTaskDetail
                  task={selectedTask}
                  workspaceId={workspaceId}
                  onBack={handleBack}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <Inbox
                    aria-hidden="true"
                    strokeWidth={1.1}
                    className="size-14 text-muted-foreground/45"
                  />
                  <p className="text-muted-foreground text-[13px]">
                    {t("notifications:inbox.selectPrompt")}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("notifications:clearDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("notifications:clearDialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {t("common:actions.cancel")}
            </AlertDialogClose>
            <AlertDialogClose
              render={
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => clearAll()}
                />
              }
            >
              {t("common:actions.clearAll")}
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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

import { Activity, CheckCheck, CircleCheck, Inbox, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ViewPillTabs } from "@/components/common/page-chrome/view-pill-tabs";
import type { DueBucket } from "@/components/my-work/due-bucket";
import { groupAssignedTasksByDueDate } from "@/components/my-work/group-assigned-tasks";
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
import type {
  WorkspaceT3CodeRunItem,
  WorkspaceT3CodeRunsResponse,
} from "@/fetchers/t3-code-integration/types";
import type {
  AssignedTask,
  AssignedTasks,
} from "@/fetchers/task/get-assigned-tasks";
import useClearNotifications from "@/hooks/mutations/notification/use-clear-notifications";
import useMarkAllNotificationsAsRead from "@/hooks/mutations/notification/use-mark-all-notifications-as-read";
import { useLocalDay } from "@/hooks/use-local-day";
import { cn } from "@/lib/cn";
import { groupWorkspaceRuns } from "@/lib/t3-code";
import type { Notification } from "@/types/notification";
import { groupNotifications } from "./group-notifications";
import { InboxAgentRunItem } from "./inbox-agent-run-item";
import { InboxListItem } from "./inbox-list-item";
import { InboxMyTaskItem } from "./inbox-my-task-item";
import { useInboxShortcuts } from "./use-inbox-shortcuts";

export type InboxTab = "agent" | "tasks" | "notifications";

type InboxListProps = {
  workspaceId: string;
  notifications: Notification[];
  selectedId: string | undefined;
  onSelect: (notification: Notification) => void;
  agentRuns?: WorkspaceT3CodeRunsResponse;
  selectedRunId?: string;
  onSelectRun?: (run: WorkspaceT3CodeRunItem) => void;
  selectedMachine?: string;
  onSelectMachine?: (machine: string) => void;
  assignedTasks?: AssignedTasks;
  assignedLoading?: boolean;
  assignedError?: boolean;
  selectedTaskId?: string;
  onSelectTask?: (task: AssignedTask) => void;
  activeTab?: InboxTab;
  onTabChange?: (tab: InboxTab) => void;
  hideToolbar?: boolean;
};

export function InboxList({
  workspaceId,
  notifications,
  selectedId,
  onSelect,
  agentRuns,
  selectedRunId,
  onSelectRun,
  selectedMachine = "",
  onSelectMachine,
  assignedTasks,
  assignedLoading = false,
  assignedError = false,
  selectedTaskId,
  onSelectTask,
  activeTab,
  onTabChange,
  hideToolbar = false,
}: InboxListProps) {
  const { t } = useTranslation();
  const day = useLocalDay();
  const [internalTab, setInternalTab] = useState<InboxTab>("notifications");
  const filter = activeTab ?? internalTab;
  const setFilter = (next: InboxTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [showClearDialog, setShowClearDialog] = useState(false);
  const { mutate: markAllAsRead } = useMarkAllNotificationsAsRead(workspaceId);
  const { mutate: clearAll } = useClearNotifications(workspaceId);

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;
  const { today, earlier } = useMemo(
    () => groupNotifications(notifications, new Date(day)),
    [notifications, day],
  );

  const groupedRuns = useMemo(
    () => groupWorkspaceRuns(agentRuns?.items ?? []),
    [agentRuns?.items],
  );
  const taskGroups = useMemo(
    () =>
      groupAssignedTasksByDueDate(assignedTasks?.tasks ?? [], new Date(day)),
    [assignedTasks?.tasks, day],
  );

  const bucketTitles: Record<DueBucket, string> = {
    overdue: t("workspace:myWork.due.overdue"),
    today: t("workspace:myWork.due.today"),
    thisWeek: t("workspace:myWork.due.thisWeek"),
    later: t("workspace:myWork.due.later"),
    noDueDate: t("workspace:myWork.due.noDueDate"),
  };

  const tabs: Array<{ value: InboxTab; label: string; count?: number }> = [
    {
      value: "agent",
      label: t("notifications:inbox.filters.agent"),
      count: agentRuns?.summary.needsAttention || undefined,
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

  const notificationGroups = [
    { id: "today", title: t("notifications:inbox.today"), items: today },
    { id: "earlier", title: t("notifications:inbox.earlier"), items: earlier },
  ].filter((group) => group.items.length > 0);

  const runGroups = [
    {
      id: "needsYou",
      title: t("notifications:inbox.agent.needsYou"),
      items: groupedRuns.needsYou,
    },
    {
      id: "running",
      title: t("notifications:inbox.agent.running"),
      items: groupedRuns.running,
    },
    {
      id: "recent",
      title: t("notifications:inbox.agent.recent"),
      items: groupedRuns.recent,
    },
  ].filter((group) => group.items.length > 0);

  useInboxShortcuts({
    workspaceId,
    notifications,
    order: filter === "notifications" ? [...today, ...earlier] : [],
    selectedId,
    onSelect,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!hideToolbar && (
        <div className="flex min-h-(--toolbar-height) shrink-0 items-center justify-between gap-2 border-b border-border/75 ps-(--row-inset) pe-3 py-1.5">
          <ViewPillTabs
            ariaLabel={t("notifications:inbox.filters.label")}
            options={tabs}
            value={filter}
            onChange={setFilter}
          />
          {filter === "agent" ? (
            agentRuns && agentRuns.machines.length > 1 && onSelectMachine ? (
              <select
                aria-label={t("notifications:inbox.agent.filterByMachine")}
                value={selectedMachine}
                onChange={(event) => onSelectMachine(event.target.value)}
                className="ms-auto h-6 max-w-28 rounded-md border border-border/75 bg-background px-1.5 text-[11.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
            ) : null
          ) : filter === "notifications" ? (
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
      )}

      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        {filter === "agent" ? (
          runGroups.length === 0 ? (
            <div className="flex flex-col items-center gap-1 px-6 py-16 text-center">
              <Activity className="mb-1 size-5 text-muted-foreground/50" />
              <p className="text-muted-foreground text-sm">
                {t("notifications:inbox.agent.emptyTitle")}
              </p>
              <p className="text-muted-foreground/70 text-xs">
                {t("notifications:inbox.agent.emptySubtitle")}
              </p>
            </div>
          ) : (
            runGroups.map((group) => (
              <section key={group.id}>
                <h2 className="px-(--data-gutter) pt-3 pb-1 font-medium text-muted-foreground text-[11.5px]">
                  {group.title} · {group.items.length}
                </h2>
                <ul className="flex flex-col gap-0.5 px-(--page-gutter)">
                  {group.items.map((run) => (
                    <InboxAgentRunItem
                      key={run.id}
                      run={run}
                      isSelected={run.id === selectedRunId}
                      onSelect={(item) => onSelectRun?.(item)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )
        ) : filter === "tasks" ? (
          assignedLoading && !assignedTasks ? (
            <p role="status" className="p-5 text-muted-foreground text-sm">
              {t("common:empty.loading")}
            </p>
          ) : assignedError && !assignedTasks ? (
            <p role="alert" className="p-5 text-muted-foreground text-sm">
              {t("workspace:myWork.loadError")}
            </p>
          ) : taskGroups.length === 0 ? (
            <div className="flex flex-col items-center gap-1 px-6 py-16 text-center">
              <CircleCheck className="mb-1 size-5 text-muted-foreground/50" />
              <p className="text-muted-foreground text-sm">
                {t("workspace:myWork.empty")}
              </p>
              <p className="text-muted-foreground/70 text-xs">
                {t("workspace:myTasks.emptyDescription")}
              </p>
            </div>
          ) : (
            taskGroups.map((group) => (
              <section key={group.id}>
                <h2
                  className={cn(
                    "px-(--data-gutter) pt-3 pb-1 font-medium text-[11.5px]",
                    group.bucket === "overdue"
                      ? "text-destructive-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {group.bucket ? bucketTitles[group.bucket] : group.title} ·{" "}
                  {group.tasks.length}
                </h2>
                <ul className="flex flex-col gap-0.5 px-(--page-gutter)">
                  {group.tasks.map((task) => (
                    <InboxMyTaskItem
                      key={task.id}
                      task={task}
                      isSelected={task.id === selectedTaskId}
                      onSelect={(item) => onSelectTask?.(item)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )
        ) : notificationGroups.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-6 py-16 text-center">
            <Inbox className="mb-1 size-5 text-muted-foreground/50" />
            <p className="text-muted-foreground text-sm">
              {t("notifications:emptyTitle")}
            </p>
            <p className="text-muted-foreground/70 text-xs">
              {t("notifications:emptySubtitle")}
            </p>
          </div>
        ) : (
          notificationGroups.map((group) => (
            <section key={group.id}>
              <h2 className="px-(--data-gutter) pt-3 pb-1 font-medium text-muted-foreground text-[11.5px]">
                {group.title}
              </h2>
              <ul className="flex flex-col gap-0.5 px-(--page-gutter)">
                {group.items.map((notification) => (
                  <InboxListItem
                    key={notification.id}
                    notification={notification}
                    isSelected={notification.id === selectedId}
                    onSelect={onSelect}
                  />
                ))}
              </ul>
            </section>
          ))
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
    </div>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import {
  ArchiveIcon,
  CalendarDaysIcon,
  CopyIcon,
  FileTextIcon,
  FlagIcon,
  GitBranchIcon,
  HashIcon,
  LinkIcon,
  type LucideIcon,
  UserMinusIcon,
  UserRoundIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  type BulkRequest,
  useBulkRequestStore,
} from "@/components/bulk-selection/bulk-request-store";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import { generateBranchName } from "@/components/task/header/branch-name";
import type getProjects from "@/fetchers/project/get-projects";
import { useBulkOperations } from "@/hooks/mutations/task/use-bulk-operations";
import { useDuplicateTask } from "@/hooks/mutations/task/use-duplicate-task";
import { useCachedProject } from "@/hooks/queries/task/use-cached-project";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { generateLink } from "@/lib/generate-link";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { getTaskPath } from "@/lib/task-link";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";
import type { TaskSelectionStore } from "./task-selection";

const findTask = (project: ProjectWithTasks | undefined, taskId: string) =>
  project &&
  [
    ...project.columns.flatMap((column) => column.tasks),
    ...project.plannedTasks,
    ...project.archivedTasks,
  ].find((task) => task.id === taskId);

type TaskActionShortcutOptions = {
  onRenameTask?: (task: Task) => void;
  onCreateSubtask?: (task: Task) => void;
};

export function useTaskActionShortcuts(
  selection: TaskSelectionStore,
  { onRenameTask, onCreateSubtask }: TaskActionShortcutOptions = {},
) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const project = useCachedProject();
  const { data: workspace } = useActiveWorkspace();
  const operations = useBulkOperations();
  const { mutate: duplicateTask } = useDuplicateTask();
  const {
    canCreateTasks,
    canUpdateTasks,
    canAssignTasks,
    canDeleteTasks,
    canUpdateLabels,
  } = useWorkspacePermission();

  const targets = () => {
    const { selectionTokens, focusedTaskId } = selection.getState();
    if (selectionTokens.size > 0)
      return { ids: [...selectionTokens.keys()], submitted: selectionTokens };
    return focusedTaskId ? { ids: [focusedTaskId], submitted: null } : null;
  };

  const request = (kind: BulkRequest) => {
    const { selectedTaskIds, focusedTaskId, selectTasks } =
      selection.getState();
    if (selectedTaskIds.size > 0) {
      useBulkRequestStore.getState().send(kind, null);
      return;
    }
    if (!focusedTaskId) return;
    selectTasks([focusedTaskId]);
    useBulkRequestStore.getState().send(kind, focusedTaskId);
  };

  const run = async (
    action: (taskIds: string[]) => Promise<unknown>,
    success: (count: number) => string,
    icon: LucideIcon,
    error: string,
  ) => {
    const target = targets();
    if (!target) return;
    try {
      await action(target.ids);
      toast.message(success(target.ids.length), { icon });
      if (target.submitted)
        selection.getState().removeFromSelection(target.submitted);
    } catch {
      toast.error(error);
    }
  };

  const copy = async (text: string, message: string, icon: LucideIcon) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.message(message, { icon });
    } catch {
      toast.error(t("tasks:shortcuts.copyFailed"));
    }
  };

  const withFocusedTask = (act: (task: Task) => void) => {
    const taskId = selection.getState().focusedTaskId;
    const task = taskId ? findTask(project, taskId) : undefined;
    if (task) act(task);
  };

  const singleTargetTask = (): Task | undefined => {
    const { focusedTaskId, selectedTaskIds } = selection.getState();
    const taskId =
      focusedTaskId ??
      (selectedTaskIds.size === 1 ? [...selectedTaskIds][0] : null);
    return taskId ? findTask(project, taskId) : undefined;
  };

  const setPriority = (priority: string) =>
    void run(
      (taskIds) => operations.bulkPriority({ taskIds, priority }),
      () => t("tasks:shortcuts.priorityUpdated"),
      FlagIcon,
      t("tasks:bulk.updatePriorityError"),
    );

  const view = { scope: "view" as const };
  const edit = { ...view, enabled: canUpdateTasks() };
  const create = { ...view, enabled: canCreateTasks() };
  const assign = { ...view, enabled: canAssignTasks() };
  const labels = { ...view, enabled: canUpdateLabels() };
  const remove = { ...view, enabled: canDeleteTasks() };

  useShortcut("changeStatus", () => request("status"), edit);
  useShortcut("changePriority", () => request("priority"), edit);
  useShortcut("setPriorityNone", () => setPriority("no-priority"), edit);
  useShortcut("setPriorityUrgent", () => setPriority("urgent"), edit);
  useShortcut("setPriorityHigh", () => setPriority("high"), edit);
  useShortcut("setPriorityMedium", () => setPriority("medium"), edit);
  useShortcut("setPriorityLow", () => setPriority("low"), edit);
  useShortcut("assignTask", () => request("assignee"), assign);
  useShortcut("changeLabels", () => request("labels"), labels);
  useShortcut("setDueDate", () => request("dueDate"), edit);
  useShortcut("deleteTask", () => request("delete"), remove);
  useShortcut(
    "renameTask",
    () => {
      const task = singleTargetTask();
      if (task) onRenameTask?.(task);
    },
    { ...view, enabled: canUpdateTasks() && Boolean(onRenameTask) },
  );
  useShortcut(
    "createSubtask",
    () => {
      const task = singleTargetTask();
      if (task) onCreateSubtask?.(task);
    },
    {
      ...view,
      enabled: canCreateTasks() && canUpdateTasks() && Boolean(onCreateSubtask),
    },
  );
  useShortcut(
    "duplicateTask",
    () => {
      const task = singleTargetTask();
      if (task) duplicateTask({ taskId: task.id });
    },
    create,
  );
  useShortcut(
    "archiveTask",
    () =>
      void run(
        (taskIds) => operations.bulkArchive(taskIds),
        () => t("tasks:shortcuts.archived"),
        ArchiveIcon,
        t("tasks:bulk.archiveError"),
      ),
    edit,
  );

  useShortcut(
    "assignToMe",
    () => {
      if (!user) return;
      void run(
        (taskIds) => operations.bulkAssign({ taskIds, userId: user.id }),
        () => t("tasks:shortcuts.assignedToMe"),
        UserRoundIcon,
        t("tasks:bulk.assignError"),
      );
    },
    assign,
  );
  useShortcut(
    "unassignTask",
    () =>
      void run(
        (taskIds) => operations.bulkAssign({ taskIds, userId: null }),
        () => t("tasks:shortcuts.unassigned"),
        UserMinusIcon,
        t("tasks:bulk.assignError"),
      ),
    assign,
  );
  useShortcut(
    "removeDueDate",
    () =>
      void run(
        (taskIds) => operations.bulkDueDate({ taskIds, dueDate: null }),
        (count) => t("tasks:bulk.updateSuccess", { count }),
        CalendarDaysIcon,
        t("tasks:bulk.updateDueDateError"),
      ),
    edit,
  );

  useShortcut(
    "copyTaskId",
    () =>
      withFocusedTask((task) => {
        const slug = project?.slug;
        if (!slug || !task.number) return;
        void copy(
          `${slug}-${task.number}`,
          t("tasks:shortcuts.idCopied"),
          HashIcon,
        );
      }),
    view,
  );
  useShortcut(
    "copyTaskTitle",
    () =>
      withFocusedTask(
        (task) =>
          void copy(task.title, t("tasks:shortcuts.titleCopied"), CopyIcon),
      ),
    view,
  );
  useShortcut(
    "copyBranchName",
    () =>
      withFocusedTask((task) => {
        const branch = generateBranchName(
          undefined,
          project?.slug,
          task.number,
          task.title,
        );
        if (!branch) return;
        void copy(
          branch,
          t("tasks:properties.taskBranchCopied"),
          GitBranchIcon,
        );
      }),
    view,
  );
  useShortcut(
    "copyAsMarkdown",
    () =>
      withFocusedTask((task) => {
        const markdown = [`# ${task.title}`, task.description?.trim()]
          .filter(Boolean)
          .join("\n\n");
        void copy(markdown, t("tasks:shortcuts.markdownCopied"), FileTextIcon);
      }),
    view,
  );
  useShortcut(
    "copyTaskUrl",
    () =>
      withFocusedTask((task) => {
        if (!project) return;
        const path = getTaskPath({
          workspaceId: project.workspaceId,
          workspace,
          projectId: task.projectId,
          workspaceProjects: queryClient.getQueryData<
            Awaited<ReturnType<typeof getProjects>>
          >(["projects", project.workspaceId]),
          taskId: task.id,
          taskNumber: task.number,
          title: task.title,
        });
        void copy(
          generateLink(path),
          t("tasks:properties.taskLinkCopied"),
          LinkIcon,
        );
      }),
    view,
  );
}

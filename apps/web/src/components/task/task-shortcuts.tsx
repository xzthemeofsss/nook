import { useNavigate } from "@tanstack/react-router";
import {
  ArchiveIcon,
  FlagIcon,
  UserMinusIcon,
  UserRoundIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import { useDuplicateTask } from "@/hooks/mutations/task/use-duplicate-task";
import { useUpdateTaskAssignee } from "@/hooks/mutations/task/use-update-task-assignee";
import { useUpdateTaskDueDate } from "@/hooks/mutations/task/use-update-task-due-date";
import { useUpdateTaskStatus } from "@/hooks/mutations/task/use-update-task-status";
import { useUpdateTaskPriority } from "@/hooks/mutations/task/use-update-task-status-priority";
import useGetTask from "@/hooks/queries/task/use-get-task";
import { useGetTasks } from "@/hooks/queries/task/use-get-tasks";
import useGetTaskRelations from "@/hooks/queries/task-relation/use-get-task-relations";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { toast } from "@/lib/toast";
import { useTaskCopyActions } from "./header/use-task-copy-actions";
import { clickTaskAction, focusTaskAction } from "./task-action-target";
import { useRelationPickerStore } from "./task-relation-picker-store";

type TaskShortcutsProps = {
  taskId: string;
  projectId: string;
  workspaceId: string;
  enabled?: boolean;
};

export function TaskShortcuts({
  taskId,
  projectId,
  workspaceId,
  enabled = true,
}: TaskShortcutsProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: task } = useGetTask(taskId);
  const { data: projectTasks } = useGetTasks(projectId, {
    refetchOnMount: false,
  });
  const copyActions = useTaskCopyActions({ taskId, projectId, workspaceId });
  const { data: relations = [] } = useGetTaskRelations(taskId);
  const { mutateAsync: updateAssignee } = useUpdateTaskAssignee();
  const { mutateAsync: updateDueDate } = useUpdateTaskDueDate();
  const { mutateAsync: updatePriority } = useUpdateTaskPriority();
  const { mutateAsync: updateStatus } = useUpdateTaskStatus();
  const { mutate: duplicateTask } = useDuplicateTask();
  const openRelationPicker = useRelationPickerStore((state) => state.open);
  const { canCreateTasks, canUpdateTasks, canAssignTasks, canUpdateLabels } =
    useWorkspacePermission();
  const active = { enabled: enabled && Boolean(task) };
  const editable = { enabled: active.enabled && canUpdateTasks() };
  const assignable = { enabled: active.enabled && canAssignTasks() };
  const labelable = { enabled: active.enabled && canUpdateLabels() };

  const openTask = (
    linked: { id: string; projectId: string } | null | undefined,
  ) => {
    if (!linked) return;
    navigate({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
      params: { workspaceId, projectId: linked.projectId, taskId: linked.id },
    });
  };

  const setPriority = async (priority: string) => {
    if (!task) return;
    try {
      await updatePriority({ ...task, priority });
      toast.message(t("tasks:shortcuts.priorityUpdated"), { icon: FlagIcon });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:popover.priority.updateError"),
      );
    }
  };

  const openSibling = (offset: -1 | 1) => {
    const tasks = projectTasks?.columns.flatMap((column) => column.tasks) ?? [];
    const index = tasks.findIndex((candidate) => candidate.id === taskId);
    if (index < 0) return;
    openTask(tasks[index + offset]);
  };

  useShortcut("changeStatus", () => clickTaskAction("status"), editable);
  useShortcut("changePriority", () => clickTaskAction("priority"), editable);
  useShortcut(
    "setPriorityNone",
    () => void setPriority("no-priority"),
    editable,
  );
  useShortcut("setPriorityUrgent", () => void setPriority("urgent"), editable);
  useShortcut("setPriorityHigh", () => void setPriority("high"), editable);
  useShortcut("setPriorityMedium", () => void setPriority("medium"), editable);
  useShortcut("setPriorityLow", () => void setPriority("low"), editable);
  useShortcut("assignTask", () => clickTaskAction("assignee"), assignable);
  useShortcut("changeLabels", () => clickTaskAction("labels"), labelable);
  useShortcut("setDueDate", () => clickTaskAction("dueDate"), editable);
  useShortcut("moveToProject", () => clickTaskAction("move"), editable);
  useShortcut("addLink", () => clickTaskAction("addLink"), editable);
  useShortcut("createSubtask", () => clickTaskAction("addSubtask"), editable);
  useShortcut("toggleResources", () => clickTaskAction("resources"), active);
  useShortcut("renameTask", () => focusTaskAction("title"), editable);
  useShortcut(
    "editDescription",
    () => focusTaskAction("description"),
    editable,
  );
  useShortcut("commentOnTask", () => focusTaskAction("comment"), active);
  useShortcut(
    "duplicateTask",
    () => {
      if (task) duplicateTask({ taskId: task.id });
    },
    { enabled: active.enabled && canCreateTasks() },
  );
  useShortcut(
    "archiveTask",
    async () => {
      if (!task || task.status === "archived") return;
      try {
        await updateStatus({ ...task, status: "archived" });
        toast.message(t("tasks:shortcuts.archived"), { icon: ArchiveIcon });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("tasks:popover.status.updateError"),
        );
      }
    },
    { enabled: editable.enabled && task?.status !== "archived" },
  );

  useShortcut(
    "assignToMe",
    async () => {
      if (!task || !user) return;
      try {
        await updateAssignee({ ...task, userId: user.id });
        toast.message(t("tasks:shortcuts.assignedToMe"), {
          icon: UserRoundIcon,
        });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("tasks:popover.assignee.updateError"),
        );
      }
    },
    assignable,
  );

  useShortcut(
    "unassignTask",
    async () => {
      if (!task) return;
      try {
        await updateAssignee({ ...task, userId: null });
        toast.message(t("tasks:shortcuts.unassigned"), { icon: UserMinusIcon });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("tasks:popover.assignee.updateError"),
        );
      }
    },
    assignable,
  );

  useShortcut(
    "removeDueDate",
    async () => {
      if (!task?.dueDate) return;
      try {
        await updateDueDate({ ...task, dueDate: null });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("tasks:popover.dueDate.updateError"),
        );
      }
    },
    editable,
  );

  useShortcut("nextTaskDetail", () => openSibling(1), active);
  useShortcut("previousTaskDetail", () => openSibling(-1), active);

  useShortcut(
    "markBlockedBy",
    () => openRelationPicker(taskId, "blockedBy"),
    editable,
  );
  useShortcut(
    "markBlocking",
    () => openRelationPicker(taskId, "blocks"),
    editable,
  );
  useShortcut(
    "markRelated",
    () => openRelationPicker(taskId, "related"),
    editable,
  );
  useShortcut("setParent", () => clickTaskAction("setParent"), editable);

  useShortcut(
    "openParent",
    () =>
      openTask(
        relations.find(
          (relation) =>
            relation.relationType === "subtask" &&
            relation.targetTaskId === taskId,
        )?.sourceTask,
      ),
    active,
  );
  useShortcut(
    "openSubtask",
    () =>
      openTask(
        relations.find(
          (relation) =>
            relation.relationType === "subtask" &&
            relation.sourceTaskId === taskId,
        )?.targetTask,
      ),
    active,
  );

  useShortcut("copyTaskId", copyActions.copyId, active);
  useShortcut("copyTaskTitle", copyActions.copyTitle, active);
  useShortcut("copyAsMarkdown", copyActions.copyMarkdown, active);
  useShortcut("copyTaskUrl", copyActions.copyLink, active);
  useShortcut("copyBranchName", copyActions.copyBranch, active);

  return null;
}

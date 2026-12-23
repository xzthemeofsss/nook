import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { LinkIcon } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { isInsidePopup } from "@/components/bulk-selection/use-bulk-selection-keys";
import { prefetchTask } from "@/hooks/queries/task/prefetch-task";
import { isComposing } from "@/lib/is-composing";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { toast } from "@/lib/toast";
import { focusTaskElement } from "./focus-task-element";
import { stepRowFocus } from "./step-row-focus";
import {
  type FocusDirection,
  findTaskGroup,
  type MoveDirection,
  moveTarget,
  stepFocus,
  type TaskGroup,
  type TaskLayout,
} from "./task-groups";
import type { TaskSelectionStore } from "./task-selection";

type TaskViewShortcutsOptions = {
  layout: TaskLayout;
  selection: TaskSelectionStore;
  getGroups: () => TaskGroup[];
  getMoveGroups?: () => TaskGroup[];
  project: { id: string; workspaceId: string } | null | undefined;
  enabled?: boolean;
  canMove?: boolean;
  onMove?: (taskId: string, overId: string, expectedGroupId?: string) => void;
  onToggleGroup?: (groupId: string) => void;
  onToggleAllGroups?: () => void;
  onExpandRow?: (rowId: string) => void;
  onCollapseRow?: (rowId: string) => void;
  onCreateTaskInGroup?: (groupId: string) => void;
};

export function useTaskViewShortcuts({
  layout,
  selection,
  getGroups,
  getMoveGroups = getGroups,
  project,
  enabled = true,
  canMove = false,
  onMove,
  onToggleGroup,
  onToggleAllGroups,
  onExpandRow,
  onCollapseRow,
  onCreateTaskInGroup,
}: TaskViewShortcutsOptions) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const focused = () => selection.getState().focusedTaskId;

  const taskRoute = (taskId: string) =>
    project
      ? ({
          to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
          params: {
            workspaceId: project.workspaceId,
            projectId: project.id,
            taskId,
          },
        } as const)
      : null;

  const focus = (taskId: string | null, rowId?: string) => {
    if (!taskId) return;
    selection.getState().setFocusedTask(taskId, rowId);
    void prefetchTask(queryClient, taskId);
    const route = taskRoute(taskId);
    if (route) void router.preloadRoute(route).catch(() => undefined);
    focusTaskElement(taskId, true, rowId);
  };

  const resolveStep = (
    direction: FocusDirection,
  ): { taskId: string; rowId?: string } | null => {
    const groups = getGroups();
    const taskId = focused();
    if (layout === "list" && groups.some((group) => group.rows)) {
      const next = stepRowFocus(
        groups,
        taskId,
        selection.getState().focusedTaskRowId,
        direction,
      );
      return next ? { taskId: next.taskId, rowId: next.rowId } : null;
    }
    const nextTaskId = stepFocus(groups, layout, taskId, direction);
    return nextTaskId ? { taskId: nextTaskId } : null;
  };

  const step = (direction: FocusDirection) => {
    const next = resolveStep(direction);
    if (next) focus(next.taskId, next.rowId);
  };

  const stepSelect = (direction: "up" | "down") => {
    const startingId = focused();
    const next = resolveStep(direction);
    if (!next) return;
    focus(next.taskId, next.rowId);
    const toSelect = startingId ? [startingId, next.taskId] : [next.taskId];
    selection.getState().selectTasks(toSelect);
  };

  const move = (direction: MoveDirection) => {
    const taskId = focused();
    const rowId = selection.getState().focusedTaskRowId;
    if (!taskId || !onMove) return;
    const groups = getMoveGroups();
    const overId = moveTarget(groups, layout, taskId, direction);
    if (!overId) return;
    if (direction === "left" || direction === "right") {
      onMove(taskId, overId);
    } else {
      const current = findTaskGroup(groups, taskId);
      if (!current) return;
      onMove(taskId, overId, current.group.id);
    }
    requestAnimationFrame(() => focusTaskElement(taskId, true, rowId));
  };

  const findFocusedGroup = () => {
    const groups = getGroups().filter((group) => !group.collapsed);
    const rowId = selection.getState().focusedTaskRowId;
    const rowGroup =
      rowId &&
      groups.find((group) => group.rows?.some((row) => row.rowId === rowId));
    return rowGroup || findTaskGroup(groups, focused())?.group || null;
  };

  const withFocusedGroup = (run: (group: TaskGroup) => void) => {
    const group = findFocusedGroup();
    if (group) run(group);
  };

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        isComposing(event)
      )
        return;
      if (isInsidePopup(event.target)) return;
      const state = selection.getState();
      if (!state.focusedTaskId || state.selectedTaskIds.size > 0) return;
      event.preventDefault();
      state.setFocusedTask(null);
      const activeElement = document.activeElement;
      if (
        activeElement instanceof HTMLElement &&
        activeElement.closest("[data-task-id]")
      ) {
        activeElement.blur();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enabled, selection]);

  const active = { enabled };
  const movable = { enabled: enabled && canMove && Boolean(onMove) };
  const boardMovable = { enabled: movable.enabled && layout === "board" };
  const grouped = { enabled: enabled && Boolean(onToggleGroup) };

  useShortcut("nextTask", () => step("down"), active);
  useShortcut("previousTask", () => step("up"), active);
  useShortcut("selectNextTask", () => stepSelect("down"), active);
  useShortcut("selectPreviousTask", () => stepSelect("up"), active);
  useShortcut(
    "focusRight",
    () => {
      if (layout === "board") {
        step("right");
        return;
      }
      const rowId = selection.getState().focusedTaskRowId ?? focused();
      if (rowId) onExpandRow?.(rowId);
    },
    { enabled: enabled && (layout === "board" || Boolean(onExpandRow)) },
  );
  useShortcut(
    "focusLeft",
    () => {
      if (layout === "board") {
        step("left");
        return;
      }
      const rowId = selection.getState().focusedTaskRowId ?? focused();
      if (rowId) onCollapseRow?.(rowId);
    },
    { enabled: enabled && (layout === "board" || Boolean(onCollapseRow)) },
  );
  useShortcut(
    "createTaskInGroup",
    () => {
      const targetGroup =
        findFocusedGroup() ??
        getGroups().find((group) => !group.collapsed) ??
        getGroups()[0];
      if (targetGroup) onCreateTaskInGroup?.(targetGroup.id);
    },
    { enabled: enabled && Boolean(onCreateTaskInGroup) },
  );

  useShortcut(
    "openFocusedTask",
    () => {
      const taskId = focused();
      const route = taskId ? taskRoute(taskId) : null;
      if (route) navigate(route);
    },
    { enabled: enabled && Boolean(project) },
  );

  useShortcut(
    "selectTask",
    () => {
      const taskId = focused();
      if (taskId) selection.getState().toggleSelection(taskId);
    },
    active,
  );
  useShortcut(
    "selectGroup",
    () =>
      withFocusedGroup((group) =>
        selection.getState().selectTasks(group.taskIds),
      ),
    active,
  );

  useShortcut(
    "copyPageUrl",
    async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        toast.message(t("tasks:shortcuts.pageUrlCopied"), { icon: LinkIcon });
      } catch {
        toast.error(t("tasks:shortcuts.copyFailed"));
      }
    },
    active,
  );

  useShortcut("moveTaskTop", () => move("top"), movable);
  useShortcut("moveTaskUp", () => move("up"), movable);
  useShortcut("moveTaskDown", () => move("down"), movable);
  useShortcut("moveTaskBottom", () => move("bottom"), movable);
  useShortcut("moveTaskLeft", () => move("left"), boardMovable);
  useShortcut("moveTaskRight", () => move("right"), boardMovable);

  useShortcut(
    "toggleGroup",
    () => withFocusedGroup((group) => onToggleGroup?.(group.id)),
    grouped,
  );
  useShortcut("toggleAllGroups", () => onToggleAllGroups?.(), grouped);
}

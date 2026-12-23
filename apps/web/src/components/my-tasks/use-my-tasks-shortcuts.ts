import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { focusTaskElement } from "@/components/project/task-view-keys/focus-task-element";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import { isComposing } from "@/lib/is-composing";
import { isInsideBlockingPopup } from "@/lib/shortcuts/registry";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";

type UseMyTasksShortcutsOptions = {
  tasks: AssignedTask[];
  workspaceId: string;
  enabled?: boolean;
};

export function useMyTasksShortcuts({
  tasks,
  workspaceId,
  enabled = true,
}: UseMyTasksShortcutsOptions) {
  const navigate = useNavigate();
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const activeFocusedTaskId =
    focusedTaskId && tasks.some((task) => task.id === focusedTaskId)
      ? focusedTaskId
      : null;

  const step = (delta: 1 | -1) => {
    if (tasks.length === 0) return;
    const currentIndex = activeFocusedTaskId
      ? tasks.findIndex((task) => task.id === activeFocusedTaskId)
      : -1;
    const nextIndex =
      currentIndex === -1
        ? delta > 0
          ? 0
          : tasks.length - 1
        : Math.max(0, Math.min(tasks.length - 1, currentIndex + delta));
    const nextTask = tasks[nextIndex];
    setFocusedTaskId(nextTask.id);
    focusTaskElement(nextTask.id, true);
  };

  useShortcut("nextTask", () => step(1), {
    enabled: enabled && tasks.length > 0,
  });
  useShortcut("previousTask", () => step(-1), {
    enabled: enabled && tasks.length > 0,
  });
  useShortcut(
    "openFocusedTask",
    () => {
      if (!activeFocusedTaskId) return;
      const task = tasks.find((item) => item.id === activeFocusedTaskId);
      if (!task) return;
      navigate({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
        params: { workspaceId, projectId: task.projectId, taskId: task.id },
      });
    },
    { enabled: enabled && Boolean(activeFocusedTaskId) },
  );

  useEffect(() => {
    if (!enabled || !activeFocusedTaskId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        isComposing(event)
      )
        return;
      if (isInsideBlockingPopup(event.target)) return;
      event.preventDefault();
      setFocusedTaskId(null);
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
  }, [enabled, activeFocusedTaskId]);

  return { focusedTaskId: activeFocusedTaskId, setFocusedTaskId };
}

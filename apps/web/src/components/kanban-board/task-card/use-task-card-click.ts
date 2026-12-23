import { useNavigate } from "@tanstack/react-router";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { isOwnDomEvent } from "@/lib/is-own-dom-event";
import useBulkSelectionStore from "@/store/bulk-selection";
import type Task from "@/types/task";

export function useTaskCardClick(task: Task) {
  const { data: workspace } = useActiveWorkspace();
  const navigate = useNavigate();
  const toggleSelection = useBulkSelectionStore(
    (state) => state.toggleSelection,
  );
  const selectRange = useBulkSelectionStore((state) => state.selectRange);
  const setSelectionAnchor = useBulkSelectionStore(
    (state) => state.setSelectionAnchor,
  );

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!task || !workspace || !isOwnDomEvent(e)) return;

    if (e.shiftKey) {
      e.preventDefault();
      selectRange(task.id);
      return;
    }

    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      toggleSelection(task.id);
      return;
    }

    setSelectionAnchor(task.id);
    navigate({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
      params: {
        workspaceId: workspace.id,
        projectId: task.projectId,
        taskId: task.id,
      },
    });
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.target !== e.currentTarget) return;
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      selectRange(task.id);
    }
  };

  return { handleClick, handleKeyDown };
}

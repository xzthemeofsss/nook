import { useState } from "react";
import { RenameTaskDialog } from "@/components/project/task-view-keys/rename-task-dialog";
import { useTaskActionShortcuts } from "@/components/project/task-view-keys/use-task-action-shortcuts";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import useBulkSelectionStore from "@/store/bulk-selection";
import type Task from "@/types/task";
import { BulkBar } from "./bulk-bar";

function BulkToolbar() {
  const { selectionTokens, clearSelection, removeFromSelection, selectAll } =
    useBulkSelectionStore();
  const [renamingTask, setRenamingTask] = useState<Task | null>(null);
  const [subtaskParent, setSubtaskParent] = useState<Task | null>(null);
  useTaskActionShortcuts(useBulkSelectionStore, {
    onRenameTask: setRenamingTask,
    onCreateSubtask: setSubtaskParent,
  });

  const returnFocus = () => {
    const taskId =
      useBulkSelectionStore.getState().focusedTaskId ?? renamingTask?.id;
    return taskId
      ? document.querySelector<HTMLElement>(`[data-task-id="${taskId}"]`)
      : null;
  };

  return (
    <>
      <BulkBar
        selectionTokens={selectionTokens}
        clearSelection={clearSelection}
        removeFromSelection={removeFromSelection}
        selectAll={selectAll}
        getFocusedTaskId={() => useBulkSelectionStore.getState().focusedTaskId}
      />
      <RenameTaskDialog
        task={renamingTask}
        onClose={() => setRenamingTask(null)}
        returnFocus={returnFocus}
      />
      {subtaskParent ? (
        <CreateTaskModal
          open
          projectId={subtaskParent.projectId}
          parentTaskId={subtaskParent.id}
          parentTaskTitle={subtaskParent.title}
          onClose={() => setSubtaskParent(null)}
        />
      ) : null}
    </>
  );
}

export default BulkToolbar;

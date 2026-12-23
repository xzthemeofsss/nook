import type { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import {
  ArrowUpRightFromSquare,
  CopyIcon,
  Ellipsis,
  FileTextIcon,
  FolderKanbanIcon,
  GitBranchIcon,
  HashIcon,
  LinkIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import ConvertTaskToProjectModal from "@/components/shared/modals/convert-task-to-project-modal";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "@/components/ui/menu";
import { usePromoteSubtask } from "@/hooks/mutations/task/use-promote-subtask";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useGetTaskRelations from "@/hooks/queries/task-relation/use-get-task-relations";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import type { useTaskCopyActions } from "./use-task-copy-actions";

type TaskMoreMenuProps = {
  taskId: string;
  workspaceId: string;
  actions: ReturnType<typeof useTaskCopyActions>;
  deleteHandle: AlertDialogPrimitive.Handle<unknown>;
};

export function TaskMoreMenu({
  taskId,
  workspaceId,
  actions,
  deleteHandle,
}: TaskMoreMenuProps) {
  const { t } = useTranslation();
  const [convertOpen, setConvertOpen] = useState(false);
  const { data: task } = useGetTask(taskId);
  const { data: relations = [] } = useGetTaskRelations(taskId);
  const { mutate: promoteSubtask, isPending: promotePending } =
    usePromoteSubtask();
  const { canCreateProjects, canUpdateTasks, canDeleteTasks } =
    useWorkspacePermission();

  const canEdit = canUpdateTasks?.() ?? false;
  const canConvertToProject = (canCreateProjects?.() ?? false) && canEdit;
  const isSubtask = Boolean(
    task?.isSubtask ||
    relations.some(
      (rel) => rel.relationType === "subtask" && rel.targetTaskId === taskId,
    ),
  );
  const showConvertSection =
    (canEdit && isSubtask) || (canConvertToProject && Boolean(task));

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("tasks:bulk.moreActions")}
              className="text-muted-foreground hover:text-foreground data-popup-open:bg-accent [&_svg]:size-[15px]"
            />
          }
        >
          <Ellipsis />
        </MenuTrigger>
        <MenuPopup align="end" className="min-w-56">
          <MenuItem onClick={actions.copyLink} className="sm:hidden">
            <LinkIcon />
            {t("tasks:properties.copyTaskLink")}
          </MenuItem>
          <MenuItem onClick={actions.copyBranch} className="sm:hidden">
            <GitBranchIcon />
            {t("tasks:properties.copyTaskBranch")}
          </MenuItem>
          <MenuItem onClick={actions.copyId}>
            <HashIcon />
            {t("navigation:shortcuts.items.copyTaskId")}
            <MenuShortcut>
              <ShortcutKeys id="copyTaskId" tone="muted" />
            </MenuShortcut>
          </MenuItem>
          <MenuItem onClick={actions.copyTitle}>
            <CopyIcon />
            {t("navigation:shortcuts.items.copyTaskTitle")}
            <MenuShortcut>
              <ShortcutKeys id="copyTaskTitle" tone="muted" />
            </MenuShortcut>
          </MenuItem>
          <MenuItem onClick={actions.copyMarkdown}>
            <FileTextIcon />
            {t("navigation:shortcuts.items.copyAsMarkdown")}
            <MenuShortcut>
              <ShortcutKeys id="copyAsMarkdown" tone="muted" />
            </MenuShortcut>
          </MenuItem>
          {showConvertSection && (
            <>
              <MenuSeparator />
              {canEdit && isSubtask && (
                <MenuItem
                  disabled={promotePending}
                  onClick={() => promoteSubtask({ taskId })}
                >
                  <ArrowUpRightFromSquare />
                  {t("tasks:actions.promoteToTask")}
                </MenuItem>
              )}
              {canConvertToProject && task && (
                <MenuItem onClick={() => setConvertOpen(true)}>
                  <FolderKanbanIcon />
                  {t("tasks:actions.convertToProject")}
                </MenuItem>
              )}
            </>
          )}
          {canDeleteTasks() && (
            <>
              <MenuSeparator />
              <MenuItem
                variant="destructive"
                onClick={() => deleteHandle.open(null)}
              >
                <Trash2Icon />
                {t("tasks:delete.action")}
                <MenuShortcut>
                  <ShortcutKeys id="deleteTask" tone="muted" />
                </MenuShortcut>
              </MenuItem>
            </>
          )}
        </MenuPopup>
      </Menu>
      {convertOpen && task && (
        <ConvertTaskToProjectModal
          open
          task={{
            id: task.id,
            title: task.title,
            description: task.description,
            descriptionDeferred: task.descriptionDeferred,
            subtaskCounts: task.subtaskCounts,
          }}
          workspaceId={workspaceId}
          onClose={() => setConvertOpen(false)}
        />
      )}
    </>
  );
}

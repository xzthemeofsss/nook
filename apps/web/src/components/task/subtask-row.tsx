import { isAgentRole } from "@kaneo/permissions";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRightFromSquare,
  FolderKanban,
  Trash2,
  Unlink,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import TaskCardContextMenuContent from "@/components/kanban-board/task-card-context-menu/task-card-context-menu-content";
import {
  type RowAction,
  RowActionsMenu,
} from "@/components/settings/row-actions-menu";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { cn } from "@/lib/cn";
import { getColumnIcon } from "@/lib/column";
import { EASE_OUT } from "@/lib/motion";
import type Task from "@/types/task";
import { ReferenceAssigneeButton } from "./sections/reference-assignee-button";
import { ReferenceStatusButton } from "./sections/reference-status-button";
import { TaskReferenceRow } from "./sections/task-reference-row";

type SubtaskRowProps = {
  task: Task;
  tasks: Task[];
  displayId: string | null;
  projectId: string;
  workspaceId: string;
  workspaceSlug?: string | null;
  isSelected: boolean;
  isFocused: boolean;
  isCompleted: boolean;
  canEdit: boolean;
  canDelete?: boolean;
  canConvertToProject?: boolean;
  selectionRadius: string;
  assignee: {
    role?: string | null;
    user?: { image?: string | null; name?: string | null } | null;
  } | null;
  onToggleComplete: () => void;
  onNavigate: () => void;
  onDeleteClick: () => void;
  onUnlink: () => void;
  onPromote?: () => void;
  onConvertToProject?: () => void;
  unlinkPending: boolean;
  promotePending?: boolean;
};

export default function SubtaskRow({
  task,
  tasks,
  displayId,
  projectId,
  workspaceId,
  workspaceSlug,
  isSelected,
  isFocused,
  isCompleted,
  canEdit,
  canDelete = false,
  canConvertToProject = false,
  selectionRadius,
  assignee,
  onToggleComplete,
  onNavigate,
  onDeleteClick,
  onUnlink,
  onPromote,
  onConvertToProject,
  unlinkPending,
  promotePending = false,
}: SubtaskRowProps) {
  const reduceMotion = useReducedMotion();
  const { t } = useTranslation();
  const archived = task.status === "archived";
  const archivedIcon = isCompleted ? "CheckCircle2" : "Circle";

  const rowActions: RowAction[] = [
    ...(canEdit && onPromote
      ? [
          {
            id: "promote",
            label: t("tasks:actions.promoteToTask"),
            icon: ArrowUpRightFromSquare,
            disabled: promotePending,
            onSelect: onPromote,
          },
        ]
      : []),
    ...(canConvertToProject && onConvertToProject
      ? [
          {
            id: "convert-to-project",
            label: t("tasks:actions.convertToProject"),
            icon: FolderKanban,
            onSelect: onConvertToProject,
          },
        ]
      : []),
    ...(canEdit
      ? [
          {
            id: "unlink",
            label: t("tasks:subtasks.unlink"),
            icon: Unlink,
            disabled: unlinkPending,
            onSelect: onUnlink,
          },
        ]
      : []),
    ...(canDelete
      ? [
          {
            id: "delete",
            label: t("tasks:actions.delete"),
            icon: Trash2,
            destructive: true,
            onSelect: onDeleteClick,
          },
        ]
      : []),
  ];

  return (
    <motion.div
      layout={!reduceMotion}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
    >
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <TaskReferenceRow
            className={cn(
              selectionRadius,
              isSelected && "bg-primary/10 hover:bg-primary/15",
              isFocused && !isSelected && "bg-accent",
            )}
            status={
              <ReferenceStatusButton
                aria-pressed={isCompleted}
                aria-label={t("tasks:subtasks.completeAria")}
                disabled={!canEdit || archived}
                onClick={onToggleComplete}
              >
                {getColumnIcon(
                  task.status,
                  isCompleted,
                  archived ? archivedIcon : undefined,
                )}
              </ReferenceStatusButton>
            }
            displayId={displayId}
            title={task.title}
            done={isCompleted}
            onOpen={onNavigate}
            tag={
              archived ? (
                <span className="shrink-0 text-muted-foreground text-xs">
                  {t("tasks:status.archived")}
                </span>
              ) : undefined
            }
            assignee={
              <ReferenceAssigneeButton
                tasks={tasks}
                workspaceId={workspaceId}
                name={assignee?.user?.name ?? task.assigneeName}
                image={assignee?.user?.image}
                isAgent={isAgentRole(assignee?.role)}
              />
            }
            action={
              (canEdit || rowActions.length > 0) && (
                <div className="flex items-center gap-0.5" data-subtask-actions>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      data-subtask-unlink
                      title={t("tasks:subtasks.unlink")}
                      aria-label={t("tasks:subtasks.removeChild", {
                        title: task.title,
                      })}
                      disabled={unlinkPending}
                      onClick={onUnlink}
                    >
                      <Unlink className="size-3" />
                    </Button>
                  )}
                  {rowActions.length > 0 && (
                    <RowActionsMenu
                      label={t("tasks:bulk.moreActions")}
                      actions={rowActions}
                      trigger={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground"
                        />
                      }
                    />
                  )}
                </div>
              )
            }
          />
        </ContextMenuTrigger>

        <TaskCardContextMenuContent
          task={task}
          taskCardContext={{
            projectId,
            worskpaceId: workspaceId,
            workspaceSlug,
          }}
          onDeleteClick={onDeleteClick}
        />
      </ContextMenu>
    </motion.div>
  );
}

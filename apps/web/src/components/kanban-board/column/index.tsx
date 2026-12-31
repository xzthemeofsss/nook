import { useDroppable } from "@dnd-kit/core";
import { cva } from "class-variance-authority";
import { Plus } from "lucide-react";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { getStatusDisplayLabel } from "@/lib/i18n/domain";
import { isVirtualColumn } from "@/lib/project-board-columns";
import { useBackgroundStore } from "@/store/background";
import type { ProjectWithTasks } from "@/types/project";
import { columnKey } from "../column-key";
import {
  guardBoardContextMenu,
  openBoardContextMenu,
} from "../guard-board-context-menu";
import ColumnDropzone from "./column-dropzone";
import { ColumnHeader } from "./column-header";
import { ColumnSortHint } from "./column-sort-hint";

type ColumnProps = {
  projectId: string;
  workspaceId: string;
  archiveTasks: ProjectWithTasks["columns"][number]["tasks"];
  column: ProjectWithTasks["columns"][number];
  activeTaskId: string | null;
  sortHint?: string;
  disableDragDrop?: boolean;
  disableSorting?: boolean;
  disableCollectionActions?: boolean;
  animateEntries?: boolean;
  columnIndex?: number;
  totalColumns?: number;
  onMoveColumn?: (from: number, to: number) => void;
  onManageColumns?: () => void;
};

export const columnVariants = cva(
  "group relative flex h-full min-h-0 w-full flex-col rounded-lg transition-colors duration-150",
  {
    defaultVariants: {
      isDropzoneOver: false,
      backgroundImage: false,
    },
    variants: {
      isDropzoneOver: {
        true: "",
        false:
          "outline-none focus-visible:outline-solid focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-board-card-focus",
      },
      backgroundImage: {
        true: "border border-border/70 bg-background/75 shadow-md",
        false: "bg-black/[0.01] dark:bg-black/[0.06]",
      },
    },
    compoundVariants: [
      {
        isDropzoneOver: true,
        backgroundImage: false,
        class:
          "outline-solid outline-2 -outline-offset-2 outline-board-card-ring",
      },
      {
        isDropzoneOver: true,
        backgroundImage: true,
        class:
          "bg-linear-to-b from-primary/10 to-primary/10 outline-solid outline-2 -outline-offset-2 outline-primary/60",
      },
    ],
  },
);

function Column({
  projectId,
  workspaceId,
  column,
  archiveTasks,
  activeTaskId,
  sortHint,
  disableDragDrop = false,
  disableSorting = false,
  disableCollectionActions = false,
  animateEntries = true,
  columnIndex,
  totalColumns,
  onMoveColumn,
  onManageColumns,
}: ColumnProps) {
  const { t } = useTranslation();
  const { canCreateTasks } = useWorkspacePermission();
  const canCreate = canCreateTasks() && !isVirtualColumn(column);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: columnKey(column),
    data: { type: "column", column },
  });
  const { background } = useBackgroundStore();
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
    null,
  );

  return (
    <>
      <ContextMenu disabled={!canCreate}>
        <ContextMenuTrigger
          asChild
          onContextMenu={guardBoardContextMenu}
          onKeyDown={canCreate ? openBoardContextMenu : undefined}
          onTouchStart={guardBoardContextMenu}
        >
          <div
            ref={setNodeRef}
            role="region"
            aria-label={getStatusDisplayLabel(
              column.slug ?? column.id,
              column.name,
            )}
            /* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the column is a keyboard-accessible context menu trigger */
            tabIndex={canCreate ? 0 : undefined}
            className={columnVariants({
              isDropzoneOver: isOver && !disableDragDrop,
              backgroundImage: !!background,
            })}
          >
            <div
              className={cn(
                "shrink-0 pe-2 ps-(--row-inset)",
                background
                  ? "rounded-t-[calc(var(--radius-xl)-1px)] bg-background"
                  : "rounded-t-lg bg-black/[0.008] dark:bg-black/[0.12]",
              )}
            >
              <ColumnHeader
                workspaceId={workspaceId}
                projectId={projectId}
                column={column}
                archiveTasks={archiveTasks}
                onCreateTask={() => setIsTaskModalOpen(true)}
                disableCollectionActions={disableCollectionActions}
                columnIndex={columnIndex}
                totalColumns={totalColumns}
                onMoveColumn={onMoveColumn}
                onManageColumns={onManageColumns}
              />
            </div>
            <div
              ref={setScrollElement}
              className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pt-1.5 pb-2 [-webkit-overflow-scrolling:touch]"
            >
              <ColumnDropzone
                scrollElement={scrollElement}
                column={column}
                activeTaskId={activeTaskId}
                disableDragDrop={disableDragDrop}
                disableSorting={disableSorting}
                animateEntries={animateEntries}
              />
            </div>
            {sortHint && <ColumnSortHint label={sortHint} />}
          </div>
        </ContextMenuTrigger>
        {canCreate && (
          <ContextMenuContent>
            <ContextMenuItem onClick={() => setIsTaskModalOpen(true)}>
              <Plus />
              {t("tasks:kanban.addTask")}
            </ContextMenuItem>
          </ContextMenuContent>
        )}
      </ContextMenu>
      <CreateTaskModal
        open={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        projectId={projectId}
        status={column.id}
        initialColumnId={column.columnId ?? null}
      />
    </>
  );
}

export default memo(Column);

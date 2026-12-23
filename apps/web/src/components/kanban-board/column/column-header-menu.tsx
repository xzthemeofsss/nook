import {
  ArrowLeft,
  ArrowRight,
  Columns3,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { EditColumnDialog } from "@/components/project/columns/edit-column-dialog";
import { errorMessage } from "@/components/project/error-message";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { useDeleteColumn } from "@/hooks/mutations/column/use-delete-column";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";

type ColumnHeaderMenuProps = {
  projectId: string;
  column: ProjectWithTasks["columns"][number] & { columnId: string };
  columnIndex?: number;
  totalColumns?: number;
  onMoveColumn?: (from: number, to: number) => void;
  onManageColumns?: () => void;
};

export function ColumnHeaderMenu({
  projectId,
  column,
  columnIndex,
  totalColumns,
  onMoveColumn,
  onManageColumns,
}: ColumnHeaderMenuProps) {
  const { t } = useTranslation();
  const { mutateAsync: deleteColumn, isPending: deleting } = useDeleteColumn();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canMoveLeft =
    columnIndex !== undefined && columnIndex > 0 && Boolean(onMoveColumn);
  const canMoveRight =
    columnIndex !== undefined &&
    totalColumns !== undefined &&
    columnIndex < totalColumns - 1 &&
    Boolean(onMoveColumn);

  const confirmDelete = async () => {
    try {
      await deleteColumn({ id: column.columnId, projectId });
      setDeleteOpen(false);
    } catch (error) {
      toast.error(
        errorMessage(error, t("settings:columnEditor.toastDeleteError")),
      );
    }
  };

  const actionLabel = t("settings:columnEditor.columnActionsAria", {
    name: column.name,
  });

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-chip-icon transition-colors hover:bg-chip-hover hover:text-board-title"
            title={actionLabel}
            aria-label={actionLabel}
          >
            <MoreHorizontal className="size-3.5" />
          </button>
        </MenuTrigger>
        <MenuPopup align="end">
          <MenuItem onClick={() => setEditOpen(true)}>
            <Pencil />
            {t("settings:columnEditor.editColumn")}
          </MenuItem>
          <MenuItem
            disabled={!canMoveLeft}
            onClick={() => {
              if (columnIndex !== undefined) {
                onMoveColumn?.(columnIndex, columnIndex - 1);
              }
            }}
          >
            <ArrowLeft />
            {t("settings:columnEditor.moveLeft")}
          </MenuItem>
          <MenuItem
            disabled={!canMoveRight}
            onClick={() => {
              if (columnIndex !== undefined) {
                onMoveColumn?.(columnIndex, columnIndex + 1);
              }
            }}
          >
            <ArrowRight />
            {t("settings:columnEditor.moveRight")}
          </MenuItem>
          {onManageColumns ? (
            <>
              <MenuSeparator />
              <MenuItem onClick={onManageColumns}>
                <Columns3 />
                {t("settings:columnEditor.manageColumns")}
              </MenuItem>
            </>
          ) : null}
          <MenuSeparator />
          <MenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            {t("settings:columnEditor.deleteConfirm")}
          </MenuItem>
        </MenuPopup>
      </Menu>

      <EditColumnDialog
        projectId={projectId}
        column={{
          id: column.columnId,
          slug: column.slug,
          name: column.name,
          icon: column.icon,
          color: column.color,
          isFinal: column.isFinal,
        }}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("settings:columnEditor.deleteTitle", { name: column.name })}
        description={t("settings:columnEditor.deleteDescription")}
        confirmLabel={t("settings:columnEditor.deleteConfirm")}
        pendingLabel={t("common:actions.deleting")}
        pending={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ColumnColorPicker } from "@/components/project/columns/column-color-picker";
import { ColumnIconPicker } from "@/components/project/columns/column-icon-picker";
import { errorMessage } from "@/components/project/error-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_COLUMN_ICON_NAMES } from "@/constants/column-icons";
import { useUpdateColumn } from "@/hooks/mutations/column/use-update-column";
import { getColumnIcon } from "@/lib/column";
import { toast } from "@/lib/toast";

export type EditableColumn = {
  id: string;
  slug: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  isFinal: boolean;
};

type EditColumnDialogProps = {
  projectId: string;
  column: EditableColumn | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditColumnDialog({
  projectId,
  column,
  open,
  onOpenChange,
}: EditColumnDialogProps) {
  const { t } = useTranslation();
  const { mutateAsync: updateColumn, isPending } = useUpdateColumn();
  const columnId = column?.id;
  const columnName = column?.name ?? "";
  const columnIcon = column?.icon ?? null;
  const columnColor = column?.color ?? null;
  const columnIsFinal = column?.isFinal ?? false;

  const [name, setName] = useState(columnName);
  const [icon, setIcon] = useState<string | null>(columnIcon);
  const [color, setColor] = useState<string | null>(columnColor);
  const [isFinal, setIsFinal] = useState(columnIsFinal);

  useEffect(() => {
    if (!open || !columnId) return;
    setName(columnName);
    setIcon(columnIcon);
    setColor(columnColor);
    setIsFinal(columnIsFinal);
  }, [open, columnId, columnName, columnIcon, columnColor, columnIsFinal]);

  if (!column) return null;

  const selectedIcon =
    icon ||
    DEFAULT_COLUMN_ICON_NAMES[
      column.slug as keyof typeof DEFAULT_COLUMN_ICON_NAMES
    ];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isPending) return;

    try {
      await updateColumn({
        id: column.id,
        projectId,
        data: {
          name: trimmed,
          icon,
          color,
          isFinal,
        },
      });
      onOpenChange(false);
    } catch (error) {
      toast.error(
        errorMessage(error, t("settings:columnEditor.toastUpdateError")),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <form onSubmit={(event) => void handleSubmit(event)}>
          <DialogHeader>
            <DialogTitle>{t("settings:columnEditor.editColumn")}</DialogTitle>
            <DialogDescription>
              {t("settings:columnEditor.editColumnDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogPanel className="space-y-4">
            <div className="flex items-center gap-2">
              <ColumnIconPicker
                selected={selectedIcon}
                label={t("settings:columnEditor.pickIconTitle")}
                disabled={isPending}
                onSelect={setIcon}
              >
                {getColumnIcon(column.slug, isFinal, icon, color)}
              </ColumnIconPicker>
              <Input
                value={name}
                disabled={isPending}
                onChange={(event) => setName(event.target.value)}
                placeholder={t("settings:columnEditor.newColumnPlaceholder")}
                aria-label={t("settings:columnEditor.newColumnPlaceholder")}
                className="flex-1"
              />
              <ColumnColorPicker
                selected={color}
                label={t("settings:columnEditor.pickColorTitle")}
                disabled={isPending}
                onSelect={setColor}
              />
            </div>

            <div className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5">
              <div className="space-y-0.5">
                <p className="font-medium text-sm text-foreground">
                  {t("settings:columnEditor.markAsDone")}
                </p>
                <p className="text-muted-foreground text-xs">
                  {t("settings:columnEditor.markAsDoneHint")}
                </p>
              </div>
              <Switch
                checked={isFinal}
                disabled={isPending}
                onCheckedChange={setIsFinal}
                aria-label={t("settings:columnEditor.markAsDone")}
              />
            </div>
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!name.trim() || isPending}
            >
              {t("settings:columnEditor.saveColumn")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

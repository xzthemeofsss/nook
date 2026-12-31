import { Plus } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { ColumnColorPicker } from "@/components/project/columns/column-color-picker";
import { ColumnIconPicker } from "@/components/project/columns/column-icon-picker";
import { errorMessage } from "@/components/project/error-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useCreateColumn } from "@/hooks/mutations/column/use-create-column";
import { getColumnIcon } from "@/lib/column";
import { isComposing } from "@/lib/is-composing";
import { toast } from "@/lib/toast";

type AddBoardColumnProps = {
  projectId: string;
};

const DEFAULT_ICON = "Circle";

export function AddBoardColumn({ projectId }: AddBoardColumnProps) {
  const { t } = useTranslation();
  const { mutateAsync: createColumn, isPending } = useCreateColumn();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [color, setColor] = useState<string | null>(null);
  const [isFinal, setIsFinal] = useState(false);

  const reset = () => {
    setEditing(false);
    setName("");
    setIcon(DEFAULT_ICON);
    setColor(null);
    setIsFinal(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isPending) return;

    try {
      await createColumn({
        projectId,
        data: {
          name: trimmed,
          icon,
          ...(color ? { color } : {}),
          ...(isFinal ? { isFinal } : {}),
        },
      });
      reset();
    } catch (error) {
      toast.error(
        errorMessage(error, t("settings:columnEditor.toastCreateError")),
      );
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event.nativeEvent)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      reset();
    }
  };

  if (!editing) {
    return (
      <div className="w-72 shrink-0 snap-start">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/80 bg-board-lane/40 px-3 text-muted-foreground text-[13px] transition-colors hover:border-border hover:bg-board-lane hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <Plus aria-hidden="true" className="size-3.5" />
          {t("settings:columnEditor.addColumn")}
        </button>
      </div>
    );
  }

  return (
    <div className="w-72 shrink-0 snap-start">
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-3 rounded-lg border border-border bg-card p-3 shadow-xs"
      >
        <div className="flex items-center gap-1.5">
          <ColumnIconPicker
            selected={icon}
            label={t("settings:columnEditor.pickIconTitle")}
            disabled={isPending}
            onSelect={setIcon}
          >
            {getColumnIcon("", isFinal, icon, color)}
          </ColumnIconPicker>
          <Input
            autoFocus
            size="sm"
            value={name}
            disabled={isPending}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={handleKeyDown}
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

        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs">
            {t("settings:columnEditor.markAsDone")}
          </span>
          <Switch
            checked={isFinal}
            disabled={isPending}
            onCheckedChange={setIsFinal}
            aria-label={t("settings:columnEditor.newColumnDoneAria")}
          />
        </div>

        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isPending}
            onClick={reset}
          >
            {t("common:actions.cancel")}
          </Button>
          <Button type="submit" size="xs" disabled={!name.trim() || isPending}>
            {t("settings:columnEditor.addColumnAction")}
          </Button>
        </div>
      </form>
    </div>
  );
}

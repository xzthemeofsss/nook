import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionMenu } from "@/components/common/option-menu/option-menu";
import {
  type StatusColumn,
  statusMenuOptions,
} from "@/components/task/menus/status-menu-options";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getColumnIcon } from "@/lib/column";
import { getStatusDisplayLabel } from "@/lib/i18n/domain";

type CreateTaskStatusPickerProps = {
  columns: StatusColumn[];
  status: string;
  disabled: boolean;
  onSelect: (slug: string) => void;
};

export function CreateTaskStatusPicker({
  columns,
  status,
  disabled,
  onSelect,
}: CreateTaskStatusPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = columns.find((column) => column.slug === status);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="inline-flex h-6 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border/60 bg-secondary/85 px-2.5 font-medium text-foreground text-xs transition-colors enabled:hover:bg-accent disabled:opacity-50 [&_svg]:size-3.5"
        >
          <span className="sr-only">{t("tasks:status.label")}</span>
          {getColumnIcon(
            status,
            current?.isFinal,
            current?.icon,
            current?.color,
          )}
          <span className="truncate">
            {getStatusDisplayLabel(status, current?.name)}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <OptionMenu
          label={t("tasks:status.label")}
          placeholder={t("tasks:bulk.statusPlaceholder")}
          options={[
            ...statusMenuOptions(columns, status),
            ...(columns.length === 0 || status === "planned"
              ? [
                  {
                    value: "planned",
                    label: t("tasks:status.planned"),
                    icon: getColumnIcon("planned"),
                    selected: status === "planned",
                  },
                ]
              : []),
          ]}
          onSelect={(value) => {
            if (!disabled) onSelect(value);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

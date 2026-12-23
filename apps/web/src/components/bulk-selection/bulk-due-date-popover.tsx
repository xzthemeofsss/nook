import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DatePickerMenu } from "@/components/common/date-picker/date-picker-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { ShortcutId } from "@/lib/shortcuts/catalog";
import { BarTooltip } from "./bar-tooltip";
import { useBulkPickerRequest } from "./use-bulk-picker-request";

const actionButtonClass =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 font-medium text-subtle text-xs outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted/70 data-popup-open:text-foreground max-lg:w-7 max-lg:justify-center max-lg:px-0 max-sm:size-9 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground hover:[&_svg]:text-foreground data-popup-open:[&_svg]:text-foreground max-sm:[&_svg]:size-4";

export function BulkDueDatePopover({
  onSelect,
  onDismiss,
  returnFocus,
  shortcutId,
}: {
  onSelect: (date: Date | null) => void;
  onDismiss?: () => void;
  returnFocus?: () => HTMLElement | null;
  shortcutId?: ShortcutId;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { openedByRequest, openedManually } = useBulkPickerRequest(
    "dueDate",
    setOpen,
  );
  const label = t("tasks:dueDate.label");

  const select = (date: Date | null) => {
    setOpen(false);
    onSelect(date);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) openedManually();
        else onDismiss?.();
      }}
    >
      <BarTooltip label={label} shortcutId={shortcutId}>
        <PopoverTrigger
          render={<button type="button" className={actionButtonClass} />}
        >
          <CalendarDays />
          <span className="max-lg:sr-only">{label}</span>
        </PopoverTrigger>
      </BarTooltip>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-65 p-0"
        finalFocus={() => (openedByRequest() && returnFocus?.()) || true}
      >
        <DatePickerMenu
          label={label}
          placeholder={t("tasks:datePicker.dueDatePlaceholder")}
          clearLabel={t("tasks:dueDate.clear")}
          value={null}
          onChange={select}
          canClear
        />
      </PopoverContent>
    </Popover>
  );
}

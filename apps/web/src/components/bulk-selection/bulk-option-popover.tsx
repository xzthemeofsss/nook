import { type ReactNode, useState } from "react";
import { OptionMenu } from "@/components/common/option-menu/option-menu";
import type { OptionMenuItem } from "@/components/common/option-menu/option-menu-item";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import type { ShortcutId } from "@/lib/shortcuts/catalog";
import { BarTooltip } from "./bar-tooltip";
import type { BulkPicker } from "./bulk-request-store";
import { useBulkPickerRequest } from "./use-bulk-picker-request";

const actionButtonClass =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 font-medium text-subtle text-xs outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted/70 data-popup-open:text-foreground max-lg:w-7 max-lg:justify-center max-lg:px-0 max-sm:size-9 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground hover:[&_svg]:text-foreground data-popup-open:[&_svg]:text-foreground max-sm:[&_svg]:size-4";

type BulkOptionPopoverProps = {
  icon: ReactNode;
  label: string;
  placeholder: string;
  options: OptionMenuItem[];
  onSelect: (value: string) => void;
  className?: string;
  picker?: BulkPicker;
  shortcutId?: ShortcutId;
  onDismiss?: () => void;
  returnFocus?: () => HTMLElement | null;
};

export function BulkOptionPopover({
  icon,
  label,
  placeholder,
  options,
  onSelect,
  className,
  picker,
  shortcutId,
  onDismiss,
  returnFocus,
}: BulkOptionPopoverProps) {
  const [open, setOpen] = useState(false);
  const { openedByRequest, openedManually } = useBulkPickerRequest(
    picker,
    setOpen,
  );

  const select = (value: string) => {
    setOpen(false);
    onSelect(value);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          openedManually();
          return;
        }
        onDismiss?.();
      }}
    >
      <BarTooltip label={label} shortcutId={shortcutId}>
        <PopoverTrigger
          render={
            <button
              type="button"
              className={cn(actionButtonClass, className)}
            />
          }
        >
          {icon}
          <span className="max-lg:sr-only">{label}</span>
        </PopoverTrigger>
      </BarTooltip>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-60 p-0"
        finalFocus={() => (openedByRequest() && returnFocus?.()) || true}
      >
        <OptionMenu
          label={label}
          placeholder={placeholder}
          options={options}
          onSelect={select}
        />
      </PopoverContent>
    </Popover>
  );
}

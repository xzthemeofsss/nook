import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { COLUMN_COLORS, resolveColumnColor } from "@/lib/column-color";

type ColumnColorPickerProps = {
  selected: string | null | undefined;
  label: string;
  disabled?: boolean;
  onSelect: (color: string | null) => void;
  onOpenChange?: (open: boolean) => void;
};

export function ColumnColorPicker({
  selected,
  label,
  disabled = false,
  onSelect,
  onOpenChange,
}: ColumnColorPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const resolvedColor = resolveColumnColor(selected);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          title={label}
          disabled={disabled}
          className="shrink-0 disabled:opacity-100"
        >
          {resolvedColor ? (
            <span
              aria-hidden="true"
              className="size-3.5 rounded-full"
              style={{ backgroundColor: resolvedColor }}
            />
          ) : (
            <span
              aria-hidden="true"
              className="size-3.5 rounded-full border border-dashed border-muted-foreground/60"
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-52" align="start">
        <div className="space-y-2 p-1.5">
          <div className="grid grid-cols-5 gap-1.5">
            {COLUMN_COLORS.map((color) => {
              const isSelected = selected === color.value;
              return (
                <button
                  key={color.value}
                  type="button"
                  aria-label={color.label}
                  aria-pressed={isSelected}
                  title={color.label}
                  onClick={() => {
                    onSelect(color.value);
                    changeOpen(false);
                  }}
                  className={cn(
                    "flex size-7 items-center justify-center rounded-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected && "bg-accent",
                  )}
                >
                  <span
                    className="flex size-4.5 items-center justify-center rounded-full"
                    style={{ backgroundColor: color.color }}
                  >
                    {isSelected ? (
                      <CheckIcon
                        aria-hidden="true"
                        className="size-3 text-white"
                      />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={!selected}
            onClick={() => {
              onSelect(null);
              changeOpen(false);
            }}
            className={cn(
              "w-full justify-start gap-2 font-normal",
              !selected && "bg-accent text-accent-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className="size-3.5 rounded-full border border-dashed border-muted-foreground/60"
            />
            <span className="flex-1 text-left">
              {t("settings:columnEditor.defaultColor")}
            </span>
            {!selected ? (
              <CheckIcon aria-hidden="true" className="size-3.5" />
            ) : null}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

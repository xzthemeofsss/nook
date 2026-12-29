import {
  ArrowDownWideNarrow,
  ArrowUpDown,
  ArrowUpNarrowWide,
  Check,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toolbarIconButtonClass } from "@/components/project/toolbar/toolbar-icon-button-class";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import type { SortConfig, SortField } from "@/lib/sort-tasks";
import { nextSortForField, SORT_FIELDS } from "./sort-fields";

type SortMenuProps = {
  sort: SortConfig;
  onSortChange: (sort: SortConfig) => void;
};

export function SortMenu({ sort, onSortChange }: SortMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const title = t("tasks:sort.title", { defaultValue: "Sort" });
  const isActive = sort.field !== "position";
  const fieldLabels: Record<SortField, string> = {
    position: t("tasks:sort.fields.position"),
    number: t("tasks:sort.fields.number"),
    priority: t("tasks:sort.fields.priority"),
    completedAt: t("tasks:sort.fields.completedAt", {
      defaultValue: "Completion date",
    }),
    createdAt: t("tasks:sort.fields.createdAt"),
    dueDate: t("tasks:sort.fields.dueDate"),
    title: t("tasks:sort.fields.title"),
  };
  const directionLabel =
    sort.direction === "asc"
      ? t("tasks:sort.ascending")
      : t("tasks:sort.descending");

  const handleSelectField = (field: SortField) => {
    if (field === sort.field) {
      if (field !== "position") {
        onSortChange({
          field,
          direction: sort.direction === "asc" ? "desc" : "asc",
        });
      }
      return;
    }
    onSortChange(nextSortForField(field));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-toolbar"
                  aria-label={title}
                  className={cn(
                    toolbarIconButtonClass,
                    isActive && "bg-accent text-foreground",
                  )}
                />
              }
            />
          }
        >
          <ArrowUpDown />
          {isActive && (
            <span
              aria-hidden="true"
              className="-top-0.5 -right-0.5 absolute size-2 rounded-full bg-foreground"
            />
          )}
        </TooltipTrigger>
        <TooltipContent>{title}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-56 rounded-xl p-1.5">
        <PopoverTitle className="px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {t("tasks:display.sortBy")}
        </PopoverTitle>
        <div className="flex flex-col gap-0.5">
          {SORT_FIELDS.map((field) => {
            const selected = sort.field === field;
            return (
              <button
                key={field}
                type="button"
                aria-pressed={selected}
                onClick={() => handleSelectField(field)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-accent",
                  selected
                    ? "font-medium text-foreground"
                    : "text-foreground/85",
                )}
              >
                <span className="truncate">{fieldLabels[field]}</span>
                {selected && (
                  <Check
                    className="size-3.5 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
        {isActive && (
          <div className="mt-1 border-t border-border pt-1">
            <button
              type="button"
              aria-label={`${t("tasks:sort.direction")}: ${directionLabel}`}
              onClick={() =>
                onSortChange({
                  ...sort,
                  direction: sort.direction === "asc" ? "desc" : "asc",
                })
              }
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <span>{directionLabel}</span>
              {sort.direction === "asc" ? (
                <ArrowUpNarrowWide className="size-3.5" aria-hidden="true" />
              ) : (
                <ArrowDownWideNarrow className="size-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

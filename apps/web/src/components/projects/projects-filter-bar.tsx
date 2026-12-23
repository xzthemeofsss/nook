import { Calendar, Eye, Layers, X } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  countActiveProjectFilters,
  type ProjectListFilters,
} from "./project-list-model";

type ProjectsFilterBarProps = {
  filters: ProjectListFilters;
  onFiltersChange: (next: ProjectListFilters) => void;
  onClear: () => void;
};

function FilterChip({
  icon,
  subject,
  operator,
  value,
  removeLabel,
  onRemove,
}: {
  icon: ReactNode;
  subject: string;
  operator: string;
  value: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <div className="inline-flex h-6.5 max-w-full origin-left items-stretch overflow-hidden rounded-md border border-border bg-background text-xs shadow-xs/5 *:border-border *:not-last:border-r dark:bg-input/32">
      <span className="flex shrink-0 items-center gap-1.5 px-2 text-muted-foreground [&>svg]:size-3.5">
        {icon}
        {subject}
      </span>
      <span className="flex shrink-0 items-center px-2 text-muted-foreground/85">
        {operator}
      </span>
      <span className="flex min-w-0 items-center truncate px-2 font-medium text-foreground">
        {value}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="inline-flex w-7 shrink-0 cursor-pointer items-center justify-center text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:bg-accent"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

export function ProjectsFilterBar({
  filters,
  onFiltersChange,
  onClear,
}: ProjectsFilterBarProps) {
  const { t } = useTranslation();

  if (countActiveProjectFilters(filters) === 0) return null;

  const isOperator = t("workspace:projects.filters.isOperator");

  return (
    <section
      aria-label={t("tasks:filterBar.label")}
      className="mx-(--page-gutter) mb-2 flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-muted px-(--row-inset) py-1.5"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {filters.status.length > 0 ? (
          <FilterChip
            icon={<Layers />}
            subject={t("workspace:projects.status")}
            operator={isOperator}
            value={filters.status
              .map((status) => t(`workspace:projects.projectStatus.${status}`))
              .join(", ")}
            removeLabel={t("tasks:filterBar.removeFilter", {
              name: t("workspace:projects.status"),
            })}
            onRemove={() => onFiltersChange({ ...filters, status: [] })}
          />
        ) : null}

        {filters.due !== "all" ? (
          <FilterChip
            icon={<Calendar />}
            subject={t("workspace:projects.targetDate")}
            operator={isOperator}
            value={t(`workspace:projects.filters.due.${filters.due}`)}
            removeLabel={t("tasks:filterBar.removeFilter", {
              name: t("workspace:projects.targetDate"),
            })}
            onRemove={() => onFiltersChange({ ...filters, due: "all" })}
          />
        ) : null}

        {filters.visibility !== "all" ? (
          <FilterChip
            icon={<Eye />}
            subject={t("workspace:projects.filters.visibilityLabel")}
            operator={isOperator}
            value={t(
              `workspace:projects.filters.visibility.${filters.visibility}`,
            )}
            removeLabel={t("tasks:filterBar.removeFilter", {
              name: t("workspace:projects.filters.visibilityLabel"),
            })}
            onRemove={() => onFiltersChange({ ...filters, visibility: "all" })}
          />
        ) : null}
      </div>

      <Button
        variant="ghost"
        size="xs"
        onClick={onClear}
        className="h-7 shrink-0 text-xs text-muted-foreground hover:text-foreground"
      >
        {t("common:actions.clearAll")}
      </Button>
    </section>
  );
}

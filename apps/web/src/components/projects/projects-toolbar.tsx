import {
  Archive,
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleDashed,
  Clock,
  ListFilter,
  Search,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type ViewPillTabOption,
  ViewPillTabs,
} from "@/components/common/page-chrome/view-pill-tabs";
import { DisplayMenu } from "@/components/project/display/display-menu";
import { DisplaySection } from "@/components/project/display/display-section";
import { SearchField } from "@/components/project/toolbar/search-field";
import { toolbarIconButtonClass } from "@/components/project/toolbar/toolbar-icon-button-class";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import {
  countActiveProjectFilters,
  type ProjectColumnKey,
  type ProjectDueFilter,
  type ProjectLifecycleStatus,
  type ProjectListFilters,
  type ProjectSort,
  type ProjectSortField,
  type ProjectViewTab,
  type ProjectVisibilityFilter,
  type ProjectVisibleColumns,
} from "./project-list-model";

type ProjectsViewTabsProps = {
  value: ProjectViewTab;
  onChange: (tab: ProjectViewTab) => void;
  counts: Record<ProjectViewTab, number>;
};

export function ProjectsViewTabs({
  value,
  onChange,
  counts,
}: ProjectsViewTabsProps) {
  const { t } = useTranslation();

  const options: ReadonlyArray<ViewPillTabOption<ProjectViewTab>> = [
    {
      value: "all",
      label: t("workspace:projects.views.all"),
      count: counts.all,
    },
    {
      value: "inProgress",
      label: t("workspace:projects.projectStatus.inProgress"),
      icon: <Clock />,
      count: counts.inProgress,
    },
    {
      value: "notStarted",
      label: t("workspace:projects.projectStatus.notStarted"),
      icon: <CircleDashed />,
      count: counts.notStarted,
    },
    {
      value: "complete",
      label: t("workspace:projects.projectStatus.complete"),
      icon: <CircleCheck />,
      count: counts.complete,
    },
    {
      value: "archived",
      label: t("workspace:projects.projectStatus.archived"),
      icon: <Archive />,
      count: counts.archived,
    },
  ];

  return (
    <ViewPillTabs
      ariaLabel={t("workspace:projects.views.label")}
      value={value}
      onChange={onChange}
      options={options}
    />
  );
}

type ProjectsToolbarActionsProps = {
  filters: ProjectListFilters;
  onFiltersChange: (next: ProjectListFilters) => void;
  sort: ProjectSort;
  onSortChange: (next: ProjectSort) => void;
  columns: ProjectVisibleColumns;
  onToggleColumn: (column: ProjectColumnKey) => void;
};

const STATUS_OPTIONS: readonly ProjectLifecycleStatus[] = [
  "inProgress",
  "notStarted",
  "complete",
  "archived",
];

const DUE_OPTIONS: readonly ProjectDueFilter[] = [
  "all",
  "withDueDate",
  "overdue",
  "noDueDate",
];

const VISIBILITY_OPTIONS: readonly ProjectVisibilityFilter[] = [
  "all",
  "public",
  "private",
];

const SORT_OPTIONS: readonly ProjectSortField[] = [
  "manual",
  "name",
  "status",
  "progress",
  "tasks",
  "dueDate",
  "createdAt",
];

const COLUMN_OPTIONS: readonly ProjectColumnKey[] = [
  "key",
  "targetDate",
  "tasks",
  "status",
  "createdAt",
];

export function ProjectsToolbarActions({
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  columns,
  onToggleColumn,
}: ProjectsToolbarActionsProps) {
  const { t } = useTranslation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const activeFilterCount = countActiveProjectFilters(filters);
  const searchExpanded = searchOpen || filters.search !== "";

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const toggleStatus = (status: ProjectLifecycleStatus) => {
    const exists = filters.status.includes(status);
    onFiltersChange({
      ...filters,
      status: exists
        ? filters.status.filter((item) => item !== status)
        : [...filters.status, status],
    });
  };

  return (
    <TooltipProvider>
      <div className="flex items-center gap-1">
        {searchExpanded ? (
          <SearchField
            ref={searchRef}
            value={filters.search}
            onChange={(search) => onFiltersChange({ ...filters, search })}
            onBlur={() => setSearchOpen(false)}
            className="flex w-40 sm:w-52"
          />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-toolbar"
                aria-label={t("tasks:toolbar.search")}
                onClick={() => setSearchOpen(true)}
                className={toolbarIconButtonClass}
              >
                <Search className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("tasks:toolbar.search")}</TooltipContent>
          </Tooltip>
        )}

        <Popover open={filterOpen} onOpenChange={setFilterOpen}>
          <Tooltip>
            <TooltipTrigger
              render={
                <PopoverTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-toolbar"
                      aria-label={t("common:actions.filter")}
                      className={cn(
                        toolbarIconButtonClass,
                        "data-popup-open:text-foreground",
                        activeFilterCount > 0 && "bg-accent text-foreground",
                      )}
                    />
                  }
                />
              }
            >
              <ListFilter className="size-3.5" />
              {activeFilterCount > 0 ? (
                <span className="-top-1 -right-1 absolute inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-semibold text-background tabular-nums">
                  {activeFilterCount}
                </span>
              ) : null}
            </TooltipTrigger>
            <TooltipContent>{t("common:actions.filter")}</TooltipContent>
          </Tooltip>
          <PopoverContent align="end" className="w-72 p-0">
            <div className="divide-y divide-border/75">
              <div className="space-y-2 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("workspace:projects.status")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((status) => {
                    const active = filters.status.includes(status);
                    return (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleStatus(status)}
                        className={cn(
                          "inline-flex h-6.5 cursor-pointer items-center rounded-md border px-2.5 text-xs transition-colors",
                          active
                            ? "border-border bg-accent font-medium text-foreground"
                            : "border-border/70 bg-background text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                        )}
                      >
                        {t(`workspace:projects.projectStatus.${status}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("workspace:projects.targetDate")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DUE_OPTIONS.map((due) => {
                    const active = filters.due === due;
                    return (
                      <button
                        key={due}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onFiltersChange({ ...filters, due })}
                        className={cn(
                          "inline-flex h-6.5 cursor-pointer items-center rounded-md border px-2.5 text-xs transition-colors",
                          active
                            ? "border-border bg-accent font-medium text-foreground"
                            : "border-border/70 bg-background text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                        )}
                      >
                        {t(`workspace:projects.filters.due.${due}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("workspace:projects.filters.visibilityLabel")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {VISIBILITY_OPTIONS.map((visibility) => {
                    const active = filters.visibility === visibility;
                    return (
                      <button
                        key={visibility}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onFiltersChange({ ...filters, visibility })
                        }
                        className={cn(
                          "inline-flex h-6.5 cursor-pointer items-center rounded-md border px-2.5 text-xs transition-colors",
                          active
                            ? "border-border bg-accent font-medium text-foreground"
                            : "border-border/70 bg-background text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                        )}
                      >
                        {t(
                          `workspace:projects.filters.visibility.${visibility}`,
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <DisplayMenu>
          <DisplaySection title={t("workspace:projects.display.ordering")}>
            <div className="flex items-center gap-1.5">
              <Select
                value={sort.field}
                onValueChange={(value) => {
                  if (typeof value === "string" && value) {
                    onSortChange({
                      ...sort,
                      field: value as ProjectSortField,
                    });
                  }
                }}
              >
                <SelectTrigger size="sm" className="h-7 flex-1 text-xs">
                  <SelectValue>
                    {t(`workspace:projects.sort.${sort.field}`)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((field) => (
                    <SelectItem key={field} value={field} className="text-xs">
                      {t(`workspace:projects.sort.${field}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {sort.field !== "manual" ? (
                <Button
                  variant="outline"
                  size="icon-sm"
                  className="size-7 shrink-0"
                  aria-label={
                    sort.direction === "asc"
                      ? t("workspace:projects.display.sortDescending")
                      : t("workspace:projects.display.sortAscending")
                  }
                  onClick={() =>
                    onSortChange({
                      ...sort,
                      direction: sort.direction === "asc" ? "desc" : "asc",
                    })
                  }
                >
                  {sort.direction === "asc" ? (
                    <ArrowUp className="size-3.5" />
                  ) : (
                    <ArrowDown className="size-3.5" />
                  )}
                </Button>
              ) : null}
            </div>
          </DisplaySection>

          <DisplaySection title={t("workspace:projects.display.properties")}>
            <div className="flex flex-wrap gap-1.5">
              {COLUMN_OPTIONS.map((column) => {
                const visible = columns[column];
                return (
                  <button
                    key={column}
                    type="button"
                    aria-pressed={visible}
                    onClick={() => onToggleColumn(column)}
                    className={cn(
                      "inline-flex h-6.5 cursor-pointer items-center rounded-md border px-2 text-xs transition-colors",
                      visible
                        ? "border-border bg-accent font-medium text-foreground"
                        : "border-border/70 bg-background text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                    )}
                  >
                    {t(`workspace:projects.columns.${column}`)}
                  </button>
                );
              })}
            </div>
          </DisplaySection>
        </DisplayMenu>
      </div>
    </TooltipProvider>
  );
}

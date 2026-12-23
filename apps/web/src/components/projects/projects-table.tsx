import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Folder,
  Forward,
  Globe,
  Settings,
  Trash2,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ProjectIcon } from "@/components/project-icon/project-icon";
import { RowActionsContextMenu } from "@/components/settings/row-actions-context-menu";
import {
  type RowAction,
  RowActionsMenu,
} from "@/components/settings/row-actions-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateMedium } from "@/lib/format";
import { EASE_OUT_CSS } from "@/lib/motion";
import { cn } from "@/lib/cn";
import {
  getProjectLifecycleStatus,
  isProjectOverdue,
  type ProjectListItem,
  type ProjectSort,
  type ProjectSortField,
  type ProjectVisibleColumns,
} from "./project-list-model";
import { ProjectStatusIndicator } from "./project-status-indicator";

type ProjectsTableProps = {
  projects: ReadonlyArray<ProjectListItem>;
  canReorder: boolean;
  canDelete: boolean;
  sort: ProjectSort;
  columns: ProjectVisibleColumns;
  onSortColumn: (field: Exclude<ProjectSortField, "manual">) => void;
  onOpenProject: (projectId: string) => void;
  onCopyLink: (projectId: string) => void;
  onOpenSettings: (projectId: string) => void;
  onRequestDelete: (project: ProjectListItem) => void;
  onReorderEnd: (event: DragEndEvent) => void;
};

function SortableProjectRow({
  id,
  canReorder,
  actions,
  onClick,
  children,
}: {
  id: string;
  canReorder: boolean;
  actions: RowAction[];
  onClick: () => void;
  children: ReactNode;
}) {
  const {
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isSorting,
  } = useSortable({
    id,
    disabled: !canReorder,
    // The reorder already moves the row; animating the index change too
    // replays the same move from a stale offset.
    animateLayoutChanges: () => false,
    transition: { duration: 200, easing: EASE_OUT_CSS },
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isSorting ? transition : undefined,
  };

  return (
    <RowActionsContextMenu
      actions={actions}
      contentClassName="min-w-44 rounded-lg"
    >
      <TableRow
        ref={setNodeRef}
        style={style}
        data-kaneo-sortable=""
        className={cn(
          "group/row h-12 cursor-pointer border-0 hover:bg-accent/80",
          isDragging && "relative z-10 bg-muted shadow-md",
        )}
        onClick={onClick}
        {...(canReorder ? listeners : {})}
      >
        {children}
      </TableRow>
    </RowActionsContextMenu>
  );
}

function SortableColumnButton({
  label,
  field,
  sort,
  align = "left",
  onSort,
}: {
  label: string;
  field: Exclude<ProjectSortField, "manual">;
  sort: ProjectSort;
  align?: "left" | "right";
  onSort: (field: Exclude<ProjectSortField, "manual">) => void;
}) {
  const active = sort.field === field;

  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
        align === "right" && "ml-auto justify-end",
        active && "text-foreground",
      )}
    >
      <span>{label}</span>
      {active ? (
        sort.direction === "asc" ? (
          <ArrowUp aria-hidden="true" className="size-3" />
        ) : (
          <ArrowDown aria-hidden="true" className="size-3" />
        )
      ) : null}
    </button>
  );
}

export function ProjectsTableSkeleton() {
  const { t } = useTranslation();

  return (
    <Table className="border-separate border-spacing-0 text-[13px] [&_td:first-child]:rounded-s-lg [&_td:last-child]:rounded-e-lg">
      <TableHeader className="[&_tr]:border-0">
        <TableRow className="border-0 hover:bg-transparent">
          <TableHead className="h-8 ps-(--data-gutter) text-xs font-medium text-muted-foreground">
            {t("workspace:projects.columns.name")}
          </TableHead>
          <TableHead className="h-8 w-36 text-xs font-medium text-muted-foreground">
            {t("workspace:projects.targetDate")}
          </TableHead>
          <TableHead className="h-8 w-24 text-right text-xs font-medium text-muted-foreground">
            {t("workspace:projects.columns.tasks")}
          </TableHead>
          <TableHead className="h-8 w-40 pe-(--data-gutter) text-xs font-medium text-muted-foreground">
            {t("workspace:projects.status")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="delayed-reveal">
        {[1, 2, 3, 4, 5].map((row) => (
          <TableRow key={row} className="h-12 border-0">
            <TableCell className="py-2 ps-(--data-gutter)">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-3.5 w-36" />
              </div>
            </TableCell>
            <TableCell className="py-2">
              <Skeleton className="h-3.5 w-20" />
            </TableCell>
            <TableCell className="py-2 text-right">
              <Skeleton className="ml-auto h-3.5 w-8" />
            </TableCell>
            <TableCell className="py-2 pe-(--data-gutter)">
              <Skeleton className="h-3.5 w-20" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function ProjectsTable({
  projects,
  canReorder,
  canDelete,
  sort,
  columns,
  onSortColumn,
  onOpenProject,
  onCopyLink,
  onOpenSettings,
  onRequestDelete,
  onReorderEnd,
}: ProjectsTableProps) {
  const { t } = useTranslation();

  // Below these thresholds the row opens on click and the table scrolls;
  // above them the gesture becomes a vertical reorder drag.
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragStart={() => document.body.classList.add("kaneo-dragging")}
      onDragEnd={(event) => {
        document.body.classList.remove("kaneo-dragging");
        onReorderEnd(event);
      }}
      onDragCancel={() => document.body.classList.remove("kaneo-dragging")}
    >
      <Table className="border-separate border-spacing-0 text-[13px] [&_td:first-child]:rounded-s-lg [&_td:last-child]:rounded-e-lg">
        <TableHeader className="[&_tr]:border-0">
          <TableRow className="border-0 hover:bg-transparent">
            <TableHead className="h-8 min-w-48 ps-(--data-gutter)">
              <SortableColumnButton
                label={t("workspace:projects.columns.name")}
                field="name"
                sort={sort}
                onSort={onSortColumn}
              />
            </TableHead>
            {columns.targetDate ? (
              <TableHead className="h-8 w-36">
                <SortableColumnButton
                  label={t("workspace:projects.targetDate")}
                  field="dueDate"
                  sort={sort}
                  onSort={onSortColumn}
                />
              </TableHead>
            ) : null}
            {columns.tasks ? (
              <TableHead className="h-8 w-24 text-right">
                <SortableColumnButton
                  label={t("workspace:projects.columns.tasks")}
                  field="tasks"
                  sort={sort}
                  align="right"
                  onSort={onSortColumn}
                />
              </TableHead>
            ) : null}
            {columns.status ? (
              <TableHead className="h-8 w-44">
                <SortableColumnButton
                  label={t("workspace:projects.status")}
                  field="progress"
                  sort={sort}
                  onSort={onSortColumn}
                />
              </TableHead>
            ) : null}
            {columns.createdAt ? (
              <TableHead className="hidden h-8 w-32 md:table-cell">
                <SortableColumnButton
                  label={t("workspace:projects.columns.createdAt")}
                  field="createdAt"
                  sort={sort}
                  onSort={onSortColumn}
                />
              </TableHead>
            ) : null}
            <TableHead className="h-8 w-10 pe-(--data-gutter)" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <SortableContext
            items={projects.map((project) => project.id)}
            strategy={verticalListSortingStrategy}
          >
            {projects.map((project) => {
              const status = getProjectLifecycleStatus(project);
              const overdue = isProjectOverdue(project);

              const actions: RowAction[] = [
                {
                  id: "view",
                  label: t("navigation:projectList.viewProject"),
                  icon: Folder,
                  onSelect: () => onOpenProject(project.id),
                },
                {
                  id: "share",
                  label: t("navigation:projectList.shareProject"),
                  icon: Forward,
                  onSelect: () => onCopyLink(project.id),
                },
                {
                  id: "settings",
                  label: t("navigation:projectList.projectSettings"),
                  icon: Settings,
                  onSelect: () => onOpenSettings(project.id),
                },
                ...(canDelete
                  ? [
                      {
                        id: "delete",
                        label: t("navigation:projectList.deleteProject"),
                        icon: Trash2,
                        destructive: true,
                        onSelect: () => onRequestDelete(project),
                      },
                    ]
                  : []),
              ];

              return (
                <SortableProjectRow
                  key={project.id}
                  id={project.id}
                  canReorder={canReorder}
                  actions={actions}
                  onClick={() => onOpenProject(project.id)}
                >
                  <TableCell className="min-w-48 max-w-0 py-2 ps-(--data-gutter)">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ProjectIcon
                        icon={project.icon}
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenProject(project.id);
                        }}
                        className="truncate text-left text-[13px] font-medium text-foreground outline-none hover:underline focus-visible:underline"
                      >
                        {project.name}
                      </button>
                      {columns.key && project.slug ? (
                        <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground/70 sm:inline">
                          {project.slug}
                        </span>
                      ) : null}
                      {project.isPublic ? (
                        <Globe
                          aria-label={t(
                            "workspace:projects.filters.visibility.public",
                          )}
                          className="size-3 shrink-0 text-muted-foreground/70"
                        />
                      ) : null}
                      {project.description ? (
                        <span className="hidden min-w-0 flex-1 truncate text-xs text-muted-foreground/75 lg:inline">
                          {project.description}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>

                  {columns.targetDate ? (
                    <TableCell className="py-2">
                      {project.statistics.dueDate ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 text-xs tabular-nums",
                            overdue
                              ? "font-medium text-due-overdue"
                              : "text-muted-foreground",
                          )}
                        >
                          <Calendar
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                          {formatDateMedium(project.statistics.dueDate)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground/50">
                          —
                        </span>
                      )}
                    </TableCell>
                  ) : null}

                  {columns.tasks ? (
                    <TableCell className="py-2 text-right">
                      <span className="text-[13px] text-foreground/80 tabular-nums">
                        {project.statistics.totalTasks}
                      </span>
                    </TableCell>
                  ) : null}

                  {columns.status ? (
                    <TableCell className="py-2">
                      <ProjectStatusIndicator
                        status={status}
                        completionPercentage={
                          project.statistics.completionPercentage
                        }
                        showLabel
                      />
                    </TableCell>
                  ) : null}

                  {columns.createdAt ? (
                    <TableCell className="hidden py-2 md:table-cell">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {project.createdAt
                          ? formatDateMedium(project.createdAt)
                          : "—"}
                      </span>
                    </TableCell>
                  ) : null}

                  <TableCell
                    className="py-2 pe-(--data-gutter) text-right"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div
                      onPointerDown={(event) => event.stopPropagation()}
                      className="inline-flex opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 group-has-data-popup-open/row:opacity-100 max-md:opacity-100"
                    >
                      <RowActionsMenu
                        label={t("navigation:sidebar.more")}
                        actions={actions}
                        contentClassName="min-w-44 rounded-lg"
                      />
                    </div>
                  </TableCell>
                </SortableProjectRow>
              );
            })}
          </SortableContext>
        </TableBody>
      </Table>
    </DndContext>
  );
}

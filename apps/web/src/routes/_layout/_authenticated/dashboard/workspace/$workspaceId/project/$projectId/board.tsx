import { createFileRoute, retainSearchParams } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ProjectLayout from "@/components/common/project-layout";
import KanbanBoard from "@/components/kanban-board";
import ListView from "@/components/list-view";
import PageTitle from "@/components/page-title";
import { BoardLoadError } from "@/components/project/board-load-error";
import { BoardRefreshError } from "@/components/project/board-refresh-error";
import { ManageColumnsDialog } from "@/components/project/columns/manage-columns-dialog";
import { ManageColumnsDisplaySection } from "@/components/project/columns/manage-columns-display-section";
import { DisplaySection } from "@/components/project/display/display-section";
import { SortMenu } from "@/components/project/display/sort-menu";
import { TaskDisplayOptions } from "@/components/project/display/task-display-options";
import { ActiveFiltersBar } from "@/components/project/task-filters/active-filters-bar";
import { ProjectToolbar } from "@/components/project/toolbar/project-toolbar";
import { TaskCount } from "@/components/project/toolbar/task-count";
import { useProjectTaskView } from "@/components/project/toolbar/use-project-task-view";
import { LayoutSwitch } from "@/components/project/views/layout-switch";
import {
  type BoardLayout,
  parseBoardLayout,
} from "@/components/project/views/project-views";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetTasks } from "@/hooks/queries/task/use-get-tasks";
import { useBoardSort } from "@/hooks/use-board-sort";
import { useStoredState } from "@/hooks/use-stored-state";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { withVirtualColumns } from "@/lib/project-board-columns";
import { sortTasks } from "@/lib/sort-tasks";
import { countColumnTasks } from "@/lib/task-filters/count-tasks";
import type Task from "@/types/task";
import { useBackgroundStore } from "@/store/background";
import { useUserPreferencesStore } from "@/store/user-preferences";

type BoardSearchParams = {
  layout?: BoardLayout;
};

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/project/$projectId/board",
)({
  component: RouteComponent,
  validateSearch: (search: Record<string, unknown>): BoardSearchParams => ({
    layout: parseBoardLayout(search.layout),
  }),
  search: { middlewares: [retainSearchParams(["layout"])] },
});

const skeletonColumns = [
  { key: "col-backlog", cards: 2 },
  { key: "col-todo", cards: 3 },
  { key: "col-progress", cards: 4 },
  { key: "col-done", cards: 2 },
  { key: "col-canceled", cards: 1 },
];

function BoardSkeleton() {
  return (
    <div className="delayed-reveal flex h-full w-full overflow-hidden bg-canvas">
      <div className="flex h-full min-w-max gap-2 px-(--page-gutter) pb-2">
        {skeletonColumns.map((col) => (
          <div
            key={col.key}
            className="flex h-full w-[min(21.25rem,calc(100vw-3rem))] shrink-0 flex-col rounded-lg bg-board-lane"
          >
            <div className="flex h-12 shrink-0 items-center gap-2 pe-2 ps-(--row-inset)">
              <Skeleton className="size-3.5 rounded-full" />
              <Skeleton className="h-3 w-24" />
            </div>
            <div className="flex flex-col gap-1.5 px-2 pt-1.5">
              {Array.from(
                { length: col.cards },
                (_, i) => `${col.key}-${i}`,
              ).map((cardKey) => (
                <div
                  key={cardKey}
                  className="flex flex-col gap-2.5 rounded-[10px] border border-board-card-border bg-board-card p-2.5"
                >
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3.5 w-4/5" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RouteComponent() {
  const { t } = useTranslation();
  const { projectId, workspaceId } = Route.useParams();
  const { layout } = Route.useSearch();
  const {
    data: project,
    isError: boardError,
    isFetching: boardFetching,
    isSuccess: boardLoaded,
    refetch: retryBoard,
  } = useGetTasks(projectId);
  const defaultView = useUserPreferencesStore((state) => state.viewMode);
  const viewMode = layout ?? defaultView;
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [manageColumnsOpen, setManageColumnsOpen] = useState(false);
  const { canCreateTasks } = useWorkspacePermission();
  const canCreate = canCreateTasks();
  const { sort, setSort } = useBoardSort(projectId);
  const [showArchived, setShowArchived] = useStoredState(
    projectId ? `kaneo:show-archived:${projectId}` : null,
    (raw) => raw === true,
    false,
  );
  const { background } = useBackgroundStore();
  const plannedLabel = t("tasks:status.planned");
  const archivedLabel = t("tasks:status.archived");
  const displayProject = useMemo(
    () =>
      project
        ? withVirtualColumns(project, {
            showPlanned: (project.plannedTasks?.length ?? 0) > 0,
            showArchived,
            plannedLabel,
            archivedLabel,
          })
        : project,
    [project, showArchived, plannedLabel, archivedLabel],
  );
  const view = useProjectTaskView({
    project: displayProject,
    projectId,
    workspaceId,
    scope: "board",
  });
  const { descriptionSearch, filters } = view;
  const { filterTasks } = filters;

  const projectTasks = useCallback(
    (tasks: Task[]) => sortTasks(filterTasks(tasks), sort),
    [filterTasks, sort],
  );
  const sortedProject = useMemo(() => {
    const filteredProject = filters.filteredProject;
    if (!filteredProject || sort.field === "position") return filteredProject;
    return {
      ...filteredProject,
      columns: filteredProject.columns.map((column) => ({
        ...column,
        tasks: sortTasks(column.tasks, sort),
      })),
    };
  }, [filters.filteredProject, sort]);

  return (
    <ProjectLayout
      projectId={projectId}
      workspaceId={workspaceId}
      activeView="board"
      boardLayout={layout}
      headerActions={
        canCreate ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setIsTaskModalOpen(true)}
            className="h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-3.5" />
            {t("workspace:home.newTask")}
          </Button>
        ) : null
      }
      toolbar={
        <ProjectToolbar
          view={view}
          sortMenu={<SortMenu sort={sort} onSortChange={setSort} />}
          display={
            <>
              <DisplaySection>
                <LayoutSwitch
                  workspaceId={workspaceId}
                  projectId={projectId}
                  currentRoute="board"
                  currentView={viewMode}
                />
              </DisplaySection>
              <TaskDisplayOptions
                projectId={projectId}
                sort={sort}
                onSortChange={setSort}
                layout={viewMode === "board" ? "cards" : "rows"}
                showBackgroundSwitch={
                  viewMode === "board" && !!project?.backgroundVersion
                }
                showArchived={showArchived}
                onShowArchivedChange={setShowArchived}
              />
              <ManageColumnsDisplaySection
                onManageColumns={() => setManageColumnsOpen(true)}
              />
            </>
          }
        />
      }
      summary={
        <TaskCount
          shown={countColumnTasks(filters.filteredProject)}
          total={countColumnTasks(displayProject)}
        />
      }
      filterBar={
        <ActiveFiltersBar
          subjects={view.subjects}
          onClear={filters.clearFilters}
          customFieldValues={filters.customFieldValues}
        />
      }
    >
      <PageTitle
        title={
          project
            ? `${project.name} / ${viewMode === "board" ? t("tasks:view.board") : t("tasks:view.list")}`
            : undefined
        }
      />
      <div className="relative flex flex-col h-full min-h-0 overflow-hidden">
        {descriptionSearch.isLoading && (
          <p role="status" className="px-4 py-2 text-sm text-muted-foreground">
            {t("tasks:descriptionSearchLoading")}
          </p>
        )}
        {descriptionSearch.isError && (
          <p role="alert" className="px-4 py-2 text-sm text-destructive">
            {t("tasks:descriptionSearchError")}{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void descriptionSearch.retry()}
            >
              {t("tasks:descriptionRetry")}
            </button>
          </p>
        )}

        {boardError && sortedProject ? (
          <BoardRefreshError
            isRetrying={boardFetching}
            onRetry={() => void retryBoard()}
          />
        ) : null}
        <div
          className={cn("flex h-full flex-1 overflow-hidden", {
            "bg-background": !background,
          })}
        >
          {sortedProject ? (
            viewMode === "board" ? (
              <KanbanBoard
                key={projectId}
                project={sortedProject}
                completeProject={displayProject}
                projectTasks={projectTasks}
                disableCollectionActions={boardFetching || boardError}
                disableDragDrop={
                  (boardFetching && !boardLoaded) ||
                  boardError ||
                  (sort.field !== "position" &&
                    sort.field !== "number" &&
                    sort.field !== "priority")
                }
                sortedByNumber={sort.field === "number"}
                sortedByPriority={sort.field === "priority"}
                onManageColumns={() => setManageColumnsOpen(true)}
              />
            ) : (
              <ListView
                key={projectId}
                project={sortedProject}
                subtaskSource={filters.subtaskSource}
                completeProject={displayProject}
                disableCollectionActions={boardFetching || boardError}
                disableDragDrop={
                  (boardFetching && !boardLoaded) ||
                  boardError ||
                  sort.field !== "position"
                }
              />
            )
          ) : boardError ? (
            <BoardLoadError
              isRetrying={boardFetching}
              onRetry={() => void retryBoard()}
            />
          ) : (
            <BoardSkeleton />
          )}
        </div>

        <CreateTaskModal
          open={isTaskModalOpen}
          projectId={projectId}
          onClose={() => setIsTaskModalOpen(false)}
        />

        {manageColumnsOpen ? (
          <ManageColumnsDialog
            projectId={projectId}
            open={manageColumnsOpen}
            onOpenChange={setManageColumnsOpen}
          />
        ) : null}
      </div>
    </ProjectLayout>
  );
}

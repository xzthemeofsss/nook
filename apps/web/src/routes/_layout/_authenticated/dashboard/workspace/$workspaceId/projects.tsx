import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Import, LayoutGrid, LinkIcon, Plus, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { TrialExpiredCallout } from "@/components/billing/trial-expired-callout";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import {
  canManualReorderProjects,
  countProjectsByTab,
  DEFAULT_PROJECT_COLUMNS,
  DEFAULT_PROJECT_FILTERS,
  DEFAULT_PROJECT_SORT,
  filterProjects,
  type ProjectColumnKey,
  type ProjectListFilters,
  type ProjectListItem,
  type ProjectSort,
  type ProjectSortField,
  type ProjectViewTab,
  type ProjectVisibleColumns,
  sortProjects,
  toggleProjectSortColumn,
} from "@/components/projects/project-list-model";
import { ProjectsFilterBar } from "@/components/projects/projects-filter-bar";
import {
  ProjectsTable,
  ProjectsTableSkeleton,
} from "@/components/projects/projects-table";
import {
  ProjectsToolbarActions,
  ProjectsViewTabs,
} from "@/components/projects/projects-toolbar";
import CreateProjectModal from "@/components/shared/modals/create-project-modal";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import useDeleteProject from "@/hooks/mutations/project/use-delete-project";
import useReorderProjects from "@/hooks/mutations/project/use-reorder-projects";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import { useCanImport } from "@/hooks/use-can-import";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { toast } from "@/lib/toast";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/projects",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] =
    useState<ProjectListItem | null>(null);
  const [activeTab, setActiveTab] = useState<ProjectViewTab>("all");
  const [filters, setFilters] = useState<ProjectListFilters>(
    DEFAULT_PROJECT_FILTERS,
  );
  const [sort, setSort] = useState<ProjectSort>(DEFAULT_PROJECT_SORT);
  const [columns, setColumns] = useState<ProjectVisibleColumns>(
    DEFAULT_PROJECT_COLUMNS,
  );
  const { workspaceId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: projects, isLoading } = useGetProjects({
    workspaceId,
    includeArchived: true,
  });
  const reorderProjects = useReorderProjects();
  const { mutateAsync: deleteProject } = useDeleteProject();

  // React state, not the query cache: dnd-kit clears its transforms with a
  // setState in the same handler, while a cache write notifies a task later,
  // leaving a frame with the transforms gone and the rows not yet moved.
  const [droppedOrder, setDroppedOrder] = useState<string[] | null>(null);

  const orderedProjects = useMemo(() => {
    const list = (projects ?? []).filter(
      (project): project is ProjectListItem =>
        Boolean(project?.id && project.statistics),
    );
    if (!droppedOrder) return list;

    const rank = new Map(droppedOrder.map((id, index) => [id, index]));

    return [...list].sort(
      (a, b) =>
        (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [projects, droppedOrder]);

  // Released once the server agrees, or a reorder made elsewhere stays pinned.
  useEffect(() => {
    if (!droppedOrder || !projects) return;
    if (projects.map((project) => project.id).join() === droppedOrder.join()) {
      setDroppedOrder(null);
    }
  }, [projects, droppedOrder]);

  const { canCreateProjects, canUpdateProjects, canDeleteProjects } =
    useWorkspacePermission();
  const canCreate = canCreateProjects();
  const canDelete = canDeleteProjects();
  const { canImport } = useCanImport();
  // Matches the API, which gates /project/reorder on `project: ["update"]`
  // alone — not the create+update+delete bundle.
  const canReorder =
    canUpdateProjects() && canManualReorderProjects(activeTab, filters, sort);

  const tabCounts = useMemo(
    () => countProjectsByTab(orderedProjects),
    [orderedProjects],
  );

  const visibleProjects = useMemo(() => {
    const filtered = filterProjects(orderedProjects, activeTab, filters);
    return sortProjects(filtered, sort);
  }, [orderedProjects, activeTab, filters, sort]);

  const handleSortColumn = (field: Exclude<ProjectSortField, "manual">) => {
    setSort((current) => toggleProjectSortColumn(current, field));
  };

  const handleToggleColumn = (column: ProjectColumnKey) => {
    setColumns((current) => ({ ...current, [column]: !current[column] }));
  };

  const handleClearFilters = () => {
    setFilters((current) => ({
      ...DEFAULT_PROJECT_FILTERS,
      search: current.search,
    }));
  };

  const handleResetView = () => {
    setActiveTab("all");
    setFilters(DEFAULT_PROJECT_FILTERS);
    setSort(DEFAULT_PROJECT_SORT);
  };

  const handleReorderEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeProjects = orderedProjects.filter(
      (project) => !project.archivedAt,
    );
    const archivedProjects = orderedProjects.filter(
      (project) => !!project.archivedAt,
    );

    const oldIndex = activeProjects.findIndex(
      (project) => project.id === active.id,
    );
    const newIndex = activeProjects.findIndex(
      (project) => project.id === over.id,
    );

    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedActive = arrayMove(activeProjects, oldIndex, newIndex);
    const nextAll = [...reorderedActive, ...archivedProjects];

    setDroppedOrder(nextAll.map((project) => project.id));

    reorderProjects(workspaceId, reorderedActive, {
      onError: () => {
        setDroppedOrder(null);
        toast.error(t("workspace:projects.reorderError"));
      },
    });
  };

  const handleCreateProject = () => {
    if (!canCreate) return;
    setIsCreateProjectOpen(true);
  };

  useShortcut("createProject", handleCreateProject, { scope: "view" });

  const handleOpenProject = (projectId: string) => {
    navigate({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
      params: { workspaceId, projectId },
    });
  };

  const handleOpenSettings = (projectId: string) => {
    navigate({
      to: "/dashboard/settings/projects/$projectId/general",
      params: { projectId },
    });
  };

  const handleCopyLink = (projectId: string) => {
    navigator.clipboard.writeText(
      `${window.location.origin}/dashboard/workspace/${workspaceId}/project/${projectId}`,
    );
    toast.success(t("navigation:projectList.linkCopied"), { icon: LinkIcon });
  };

  const headerActions = canCreate ? (
    <Button
      variant="ghost"
      size="xs"
      onClick={handleCreateProject}
      className="h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      <Plus className="size-3.5" />
      {t("workspace:projects.createProject")}
    </Button>
  ) : null;

  const hasAnyProjects = orderedProjects.length > 0;

  return (
    <>
      <PageTitle title={t("workspace:projects.pageTitle")} />
      <WorkspaceLayout
        title={t("workspace:projects.pageTitle")}
        headerActions={headerActions}
        toolbar={
          isLoading || hasAnyProjects ? (
            <ProjectsViewTabs
              value={activeTab}
              onChange={setActiveTab}
              counts={tabCounts}
            />
          ) : null
        }
        toolbarRight={
          hasAnyProjects ? (
            <ProjectsToolbarActions
              filters={filters}
              onFiltersChange={setFilters}
              sort={sort}
              onSortChange={setSort}
              columns={columns}
              onToggleColumn={handleToggleColumn}
            />
          ) : null
        }
        filterBar={
          hasAnyProjects ? (
            <ProjectsFilterBar
              filters={filters}
              onFiltersChange={setFilters}
              onClear={handleClearFilters}
            />
          ) : null
        }
      >
        <TrialExpiredCallout workspaceId={workspaceId} className="m-4" />

        {isLoading ? (
          <ProjectsTableSkeleton />
        ) : !hasAnyProjects ? (
          <Empty className="min-h-[60vh]">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayoutGrid />
              </EmptyMedia>
              <EmptyTitle>{t("workspace:projects.emptyTitle")}</EmptyTitle>
              <EmptyDescription>
                {canCreate
                  ? t("workspace:projects.emptyDescription")
                  : t("workspace:projects.emptyDescriptionReadOnly")}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center">
              {canCreate ? (
                <Button onClick={handleCreateProject}>
                  <Plus />
                  {t("workspace:projects.createProject")}
                </Button>
              ) : null}
              {canImport ? (
                <Button
                  variant="outline"
                  render={<Link to="/dashboard/settings/workspace/import" />}
                >
                  <Import />
                  {t("settings:workspaceImport.entry.projectsEmpty")}
                </Button>
              ) : null}
            </EmptyContent>
          </Empty>
        ) : visibleProjects.length === 0 ? (
          <Empty className="min-h-[50vh]">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayoutGrid />
              </EmptyMedia>
              <EmptyTitle>
                {t("workspace:projects.emptyFilteredTitle")}
              </EmptyTitle>
              <EmptyDescription>
                {t("workspace:projects.emptyFilteredDescription")}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" onClick={handleResetView}>
                {t("workspace:projects.resetFilters")}
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ProjectsTable
            projects={visibleProjects}
            canReorder={canReorder}
            canDelete={canDelete}
            sort={sort}
            columns={columns}
            onSortColumn={handleSortColumn}
            onOpenProject={handleOpenProject}
            onCopyLink={handleCopyLink}
            onOpenSettings={handleOpenSettings}
            onRequestDelete={setProjectToDelete}
            onReorderEnd={handleReorderEnd}
          />
        )}
      </WorkspaceLayout>

      <CreateProjectModal
        open={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
      />

      <AlertDialog
        open={Boolean(projectToDelete)}
        onOpenChange={(open) => {
          if (!open) setProjectToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("navigation:projectList.deleteConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("navigation:projectList.deleteConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {t("common:actions.cancel")}
            </AlertDialogClose>
            <AlertDialogClose
              render={
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={async () => {
                    if (!projectToDelete) return;
                    try {
                      await deleteProject({ id: projectToDelete.id });
                      toast.success(t("navigation:projectList.deletedToast"), {
                        icon: Trash2Icon,
                      });
                      queryClient.invalidateQueries({
                        queryKey: ["projects"],
                      });
                      setProjectToDelete(null);
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : t("common:error.messages.unknown"),
                      );
                    }
                  }}
                />
              }
            >
              {t("navigation:projectList.deleteProject")}
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

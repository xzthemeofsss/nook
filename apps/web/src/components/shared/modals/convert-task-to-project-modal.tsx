import { useNavigate } from "@tanstack/react-router";
import { FolderKanbanIcon, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ProjectIconPicker } from "@/components/project-icon/project-icon-picker";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Radio, RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type { ConvertTaskSourceAction } from "@/fetchers/task/convert-task-to-project";
import { useConvertTaskToProject } from "@/hooks/mutations/task/use-convert-task-to-project";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useGetTaskRelations from "@/hooks/queries/task-relation/use-get-task-relations";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import generateProjectSlug from "@/lib/generate-project-id";
import { DEFAULT_PROJECT_ICON } from "@/lib/project-icon";
import { toast } from "@/lib/toast";
import type Task from "@/types/task";

type ConvertTaskToProjectModalProps = {
  open: boolean;
  task: Pick<
    Task,
    "id" | "title" | "description" | "descriptionDeferred" | "subtaskCounts"
  >;
  workspaceId: string;
  onClose: () => void;
};

export default function ConvertTaskToProjectModal({
  open,
  task,
  workspaceId,
  onClose,
}: ConvertTaskToProjectModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: workspace } = useActiveWorkspace();
  const { canDeleteTasks } = useWorkspacePermission();
  const canDelete = canDeleteTasks();

  const { data: fullTask } = useGetTask(open ? task.id : "");
  const { data: relations = [] } = useGetTaskRelations(open ? task.id : "");

  const [name, setName] = useState(task.title);
  const [slug, setSlug] = useState(() => generateProjectSlug(task.title));
  const [slugEdited, setSlugEdited] = useState(false);
  const [selectedIcon, setSelectedIcon] =
    useState<string>(DEFAULT_PROJECT_ICON);
  const [description, setDescription] = useState(task.description ?? "");
  const [descriptionEdited, setDescriptionEdited] = useState(false);
  const [sourceTaskAction, setSourceTaskAction] =
    useState<ConvertTaskSourceAction>("archive");

  const { mutateAsync: convertTaskToProject, isPending: isSubmitting } =
    useConvertTaskToProject();

  useEffect(() => {
    if (!open) return;
    setName(task.title);
    setSlug(generateProjectSlug(task.title));
    setSlugEdited(false);
    setSelectedIcon(DEFAULT_PROJECT_ICON);
    setDescription(task.description ?? "");
    setDescriptionEdited(false);
    setSourceTaskAction("archive");
  }, [open, task.id, task.title, task.description]);

  useEffect(() => {
    if (!open || descriptionEdited) return;
    if (fullTask && typeof fullTask.description === "string") {
      setDescription(fullTask.description);
    }
  }, [open, descriptionEdited, fullTask]);

  const directSubtaskCount = relations.filter(
    (rel) => rel.relationType === "subtask" && rel.sourceTaskId === task.id,
  ).length;
  const subtaskCount =
    directSubtaskCount > 0
      ? directSubtaskCount
      : (task.subtaskCounts?.total ?? 0);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextName = e.target.value;
    setName(nextName);
    if (!slugEdited) {
      setSlug(generateProjectSlug(nextName));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (!trimmedName || !trimmedSlug) return;

    const effectiveAction: ConvertTaskSourceAction =
      sourceTaskAction === "delete" && canDelete ? "delete" : "archive";

    try {
      const result = await convertTaskToProject({
        taskId: task.id,
        name: trimmedName,
        slug: trimmedSlug,
        icon: selectedIcon,
        description,
        sourceTaskAction: effectiveAction,
      });

      toast.success(
        result.migratedCount > 0
          ? t("tasks:convertToProject.successWithSubtasks", {
              name: result.project.name,
              count: result.migratedCount,
            })
          : t("tasks:convertToProject.success", {
              name: result.project.name,
            }),
        { icon: FolderKanbanIcon },
      );

      onClose();

      await navigate({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
        params: {
          workspaceId: workspace?.id ?? workspaceId,
          projectId: result.project.id,
        },
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:convertToProject.error"),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-w-[560px] gap-0 overflow-hidden rounded-2xl border-popover-border bg-popover p-0 shadow-dialog"
        showCloseButton={false}
      >
        <DialogHeader className="gap-1.5 px-4 pt-3.5 pb-1.5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="sr-only">
              {t("tasks:convertToProject.title")}
            </DialogTitle>
            <Breadcrumb>
              <BreadcrumbList className="gap-1.5 text-xs">
                <BreadcrumbItem className="inline-flex h-6 items-center rounded-md border border-border/75 bg-secondary/70 px-2 text-xs font-medium text-foreground">
                  {workspace?.name?.toUpperCase() ||
                    t("common:modals.createProject.workspaceFallback")}
                </BreadcrumbItem>
                <BreadcrumbSeparator className="text-muted-foreground/60 [&>svg]:size-3" />
                <BreadcrumbItem className="font-medium text-muted-foreground text-xs">
                  {t("tasks:convertToProject.breadcrumb")}
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <button
              type="button"
              aria-label={t("common:actions.close")}
              onClick={onClose}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </div>
          <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
            {subtaskCount > 0
              ? t("tasks:convertToProject.descriptionWithSubtasks", {
                  count: subtaskCount,
                })
              : t("tasks:convertToProject.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-3 px-4 pt-1">
            <ProjectIconPicker
              variant="icon"
              align="start"
              value={selectedIcon}
              onChange={setSelectedIcon}
              triggerTitle={t("common:modals.createProject.pickIcon")}
            />

            <Input
              unstyled
              value={name}
              onChange={handleNameChange}
              autoFocus
              placeholder={t("common:modals.createProject.projectName")}
              className="w-full [&_[data-slot=input]]:h-auto [&_[data-slot=input]]:px-0 [&_[data-slot=input]]:py-1 [&_[data-slot=input]]:text-lg [&_[data-slot=input]]:leading-6 [&_[data-slot=input]]:font-medium [&_[data-slot=input]]:tracking-[-0.012em] [&_[data-slot=input]]:text-foreground [&_[data-slot=input]]:placeholder:text-muted-foreground/65 [&_[data-slot=input]]:outline-none"
              required
            />
          </div>

          <div className="space-y-3 px-4">
            <div className="flex items-center gap-3 rounded-xl border border-border/75 bg-secondary/50 p-2.5">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="convert-project-key"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t("common:modals.createProject.keyLabel")}
                </label>
                <Input
                  id="convert-project-key"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="PRO"
                  maxLength={8}
                  className="h-7 w-20 rounded-md border-border bg-background text-center font-medium text-xs transition-colors duration-150"
                  required
                />
              </div>
              <div className="flex-1 text-xs text-muted-foreground/80">
                {t("common:modals.createProject.keyHint", {
                  example: slug || "ABC",
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="convert-project-description"
                className="text-xs font-medium text-muted-foreground"
              >
                {t("tasks:convertToProject.projectDescriptionLabel")}
              </label>
              <Textarea
                id="convert-project-description"
                size="sm"
                value={description}
                onChange={(e) => {
                  setDescriptionEdited(true);
                  setDescription(e.target.value);
                }}
                placeholder={t(
                  "tasks:convertToProject.projectDescriptionPlaceholder",
                )}
                rows={3}
              />
            </div>

            <div className="space-y-1.5 pt-0.5">
              <span className="block text-xs font-medium text-muted-foreground">
                {t("tasks:convertToProject.sourceTaskLabel")}
              </span>
              <RadioGroup
                value={sourceTaskAction}
                onValueChange={(value) => {
                  if (value === "archive" || value === "delete") {
                    setSourceTaskAction(value);
                  }
                }}
                className="gap-1.5"
              >
                <label
                  htmlFor="convert-source-archive"
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 px-3 py-2 transition-colors hover:bg-secondary/50"
                >
                  <Radio
                    id="convert-source-archive"
                    value="archive"
                    className="mt-0.5"
                  />
                  <span className="flex flex-col gap-0.5 text-xs">
                    <span className="font-medium text-foreground">
                      {t("tasks:convertToProject.archiveSourceTitle")}
                    </span>
                    <span className="text-muted-foreground">
                      {t("tasks:convertToProject.archiveSourceDescription")}
                    </span>
                  </span>
                </label>

                {canDelete && (
                  <label
                    htmlFor="convert-source-delete"
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 px-3 py-2 transition-colors hover:bg-secondary/50"
                  >
                    <Radio
                      id="convert-source-delete"
                      value="delete"
                      className="mt-0.5"
                    />
                    <span className="flex flex-col gap-0.5 text-xs">
                      <span className="font-medium text-foreground">
                        {t("tasks:convertToProject.deleteSourceTitle")}
                      </span>
                      <span className="text-muted-foreground">
                        {t("tasks:convertToProject.deleteSourceDescription")}
                      </span>
                    </span>
                  </label>
                )}
              </RadioGroup>
            </div>
          </div>

          <DialogFooter className="border-t border-border/60 bg-popover px-4 py-2.5 sm:py-2.5">
            <Button
              type="button"
              onClick={onClose}
              variant="ghost"
              size="sm"
              className="h-7 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || !slug.trim()}
              loading={isSubmitting}
              size="sm"
              className="h-7 rounded-full bg-primary px-3 text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {t("tasks:convertToProject.submitButton")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

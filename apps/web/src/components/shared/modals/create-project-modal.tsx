import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { SquarePlusIcon } from "lucide-react";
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
import useCreateProject from "@/hooks/mutations/project/use-create-project";
import useUploadProjectIcon from "@/hooks/mutations/project/use-upload-project-icon";
import { prefetchBoard } from "@/hooks/queries/task/prefetch-board";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useCanImport } from "@/hooks/use-can-import";
import generateProjectSlug from "@/lib/generate-project-id";
import { MAX_AVATAR_SOURCE_BYTES } from "@/lib/prepare-avatar-image";
import { DEFAULT_PROJECT_ICON } from "@/lib/project-icon";
import { toast } from "@/lib/toast";

type CreateProjectModalProps = {
  open: boolean;
  onClose: () => void;
};

function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [selectedIcon, setSelectedIcon] =
    useState<string>(DEFAULT_PROJECT_ICON);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const { data: workspace } = useActiveWorkspace();
  const { canImport } = useCanImport();
  const { mutateAsync } = useCreateProject({
    name,
    slug,
    workspaceId: workspace?.id ?? "",
    icon: pendingImageFile ? DEFAULT_PROJECT_ICON : selectedIcon,
  });
  const { mutateAsync: uploadProjectIcon } = useUploadProjectIcon(
    workspace?.id,
  );
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (pendingImageUrl) URL.revokeObjectURL(pendingImageUrl);
    };
  }, [pendingImageUrl]);

  const clearPendingImage = () => {
    setPendingImageFile(null);
    setPendingImageUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  };

  const handleClose = () => {
    setName("");
    setSlug("");
    setSelectedIcon(DEFAULT_PROJECT_ICON);
    clearPendingImage();
    onClose();
  };

  const handleSelectImage = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error(t("common:projectIcon.invalidImageType"));
      return false;
    }
    if (file.size > MAX_AVATAR_SOURCE_BYTES) {
      toast.error(t("common:projectIcon.imageTooLarge"));
      return false;
    }
    const previewUrl = URL.createObjectURL(file);
    setPendingImageFile(file);
    setPendingImageUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return previewUrl;
    });
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      const { id } = await mutateAsync();
      if (pendingImageFile) {
        try {
          await uploadProjectIcon({ projectId: id, file: pendingImageFile });
        } catch (uploadError) {
          toast.error(
            uploadError instanceof Error
              ? uploadError.message
              : t("common:projectIcon.uploadError"),
          );
        }
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        prefetchBoard(queryClient, id),
      ]);

      await navigate({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
        params: {
          workspaceId: workspace?.id ?? "",
          projectId: id,
        },
      });

      toast.success("Project created successfully", { icon: SquarePlusIcon });
      handleClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("common:modals.createProject.errorToast"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    setSlug(generateProjectSlug(newName));
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="max-w-md gap-0 overflow-hidden rounded-2xl border-border/80 bg-popover p-0 shadow-2xl"
        showCloseButton
      >
        <DialogHeader className="px-4 pt-3.5 pb-1.5 gap-1.5">
          <DialogTitle className="sr-only">
            {t("common:modals.createProject.title")}
          </DialogTitle>
          <Breadcrumb>
            <BreadcrumbList className="gap-1.5 text-xs">
              <BreadcrumbItem className="inline-flex h-6 items-center rounded-full border border-border/60 bg-secondary/85 px-2.5 font-medium tracking-wide text-foreground">
                {workspace?.name?.toUpperCase() ||
                  t("common:modals.createProject.workspaceFallback")}
              </BreadcrumbItem>
              <BreadcrumbSeparator className="text-muted-foreground/60 [&>svg]:size-3" />
              <BreadcrumbItem className="text-muted-foreground font-medium">
                {t("common:modals.createProject.breadcrumbNew")}
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <DialogDescription className="sr-only">
            {t("common:modals.createProject.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-4 px-4 pt-1">
            <ProjectIconPicker
              variant="icon"
              align="start"
              value={pendingImageUrl ?? selectedIcon}
              onChange={(next) => {
                clearPendingImage();
                setSelectedIcon(next);
              }}
              onSelectImage={handleSelectImage}
              triggerTitle={t("common:modals.createProject.pickIcon")}
            />

            <Input
              unstyled
              value={name}
              onChange={handleNameChange}
              autoFocus
              placeholder={t("common:modals.createProject.projectName")}
              className="w-full [&_[data-slot=input]]:h-auto [&_[data-slot=input]]:px-0 [&_[data-slot=input]]:py-1 [&_[data-slot=input]]:text-[18px] [&_[data-slot=input]]:leading-[24px] [&_[data-slot=input]]:font-medium [&_[data-slot=input]]:tracking-[-0.01em] [&_[data-slot=input]]:text-foreground [&_[data-slot=input]]:placeholder:text-muted-foreground/65 [&_[data-slot=input]]:outline-none"
              required
            />
          </div>

          <div className="space-y-2.5 px-4">
            <div className="flex items-center gap-3 rounded-xl border border-border/75 bg-secondary/50 p-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("common:modals.createProject.keyLabel")}
                </span>
                <Input
                  id="project-key"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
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
            {canImport && (
              <p className="text-muted-foreground text-xs">
                {t("settings:workspaceImport.entry.createProjectPrompt")}{" "}
                <Link
                  to="/dashboard/settings/workspace/import"
                  onClick={handleClose}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {t("settings:workspaceImport.entry.createProjectLink")}
                </Link>
              </p>
            )}
          </div>

          <DialogFooter className="border-t border-border/75 bg-popover px-4 py-2.5">
            <Button
              type="button"
              onClick={handleClose}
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
              className="h-7 rounded-full bg-primary px-3.5 text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {t("common:modals.createProject.createButton")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateProjectModal;

import { useNavigate } from "@tanstack/react-router";
import { SquarePlusIcon, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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
import useCreateWorkspace from "@/hooks/queries/workspace/use-create-workspace";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

type CreateWorkspaceModalProps = {
  open: boolean;
  onClose: () => void;
};

function CreateWorkspaceModal({ open, onClose }: CreateWorkspaceModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { mutateAsync } = useCreateWorkspace();

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [open]);

  const handleClose = () => {
    setName("");
    setDescription("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      const createdWorkspace = await mutateAsync({ name, description });

      await authClient.organization.setActive({
        organizationId: createdWorkspace.id,
      });

      await navigate({
        to: "/dashboard/workspace/$workspaceId",
        params: {
          workspaceId: createdWorkspace.id,
        },
      });

      toast.success(t("common:modals.createWorkspace.successToast"), {
        icon: SquarePlusIcon,
      });
      handleClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("common:modals.createWorkspace.errorToast"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleClose()}>
      <DialogContent
        className="max-w-[560px] gap-0 overflow-hidden rounded-2xl border-popover-border bg-popover p-0 shadow-dialog"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-center justify-between gap-2 px-4 pt-3.5 pb-1.5">
          <DialogTitle asChild>
            <Breadcrumb>
              <BreadcrumbList className="gap-1.5 text-xs">
                <BreadcrumbItem className="inline-flex h-6 items-center rounded-md border border-border/75 bg-secondary/70 px-2 text-xs font-medium text-foreground">
                  {t("common:modals.createWorkspace.breadcrumbKaneo")}
                </BreadcrumbItem>
                <BreadcrumbSeparator className="text-muted-foreground/60 [&>svg]:size-3" />
                <BreadcrumbItem className="font-medium text-muted-foreground text-xs">
                  {t("common:modals.createWorkspace.title")}
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </DialogTitle>
          <button
            type="button"
            aria-label={t("common:actions.close")}
            onClick={handleClose}
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
          <DialogDescription className="sr-only">
            {t("common:modals.createWorkspace.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2 px-4 pt-1 pb-2">
            <Input
              ref={inputRef}
              unstyled
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("common:modals.createWorkspace.namePlaceholder")}
              className="w-full [&_[data-slot=input]]:h-auto [&_[data-slot=input]]:px-0 [&_[data-slot=input]]:py-1 [&_[data-slot=input]]:text-lg [&_[data-slot=input]]:leading-6 [&_[data-slot=input]]:font-medium [&_[data-slot=input]]:tracking-[-0.012em] [&_[data-slot=input]]:text-foreground [&_[data-slot=input]]:placeholder:text-muted-foreground/65 [&_[data-slot=input]]:outline-none"
              required
            />

            <Input
              unstyled
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                "common:modals.createWorkspace.descriptionPlaceholder",
              )}
              className="w-full [&_[data-slot=input]]:h-auto [&_[data-slot=input]]:px-0 [&_[data-slot=input]]:py-1 [&_[data-slot=input]]:text-sm [&_[data-slot=input]]:leading-relaxed [&_[data-slot=input]]:text-foreground [&_[data-slot=input]]:placeholder:text-muted-foreground/65 [&_[data-slot=input]]:outline-none"
            />
          </div>

          <DialogFooter className="border-t border-border/60 bg-popover px-4 py-2.5 sm:py-2.5">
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
              disabled={!name.trim()}
              loading={isSubmitting}
              size="sm"
              className="h-7 rounded-full px-3 text-xs font-medium disabled:opacity-50"
            >
              {t("common:modals.createWorkspace.createButton")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateWorkspaceModal;

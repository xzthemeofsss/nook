import { type FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useUpdateTaskTitle } from "@/hooks/mutations/task/use-update-task-title";
import { isComposing } from "@/lib/is-composing";
import { stripLineBreaks } from "@/lib/strip-line-breaks";
import { toast } from "@/lib/toast";
import type Task from "@/types/task";

type RenameTaskDialogProps = {
  task: Task | null;
  onClose: () => void;
  returnFocus?: () => HTMLElement | null;
};

export function RenameTaskDialog({
  task,
  onClose,
  returnFocus,
}: RenameTaskDialogProps) {
  const { t } = useTranslation();
  const { mutateAsync: updateTaskTitle, isPending } = useUpdateTaskTitle();
  const [title, setTitle] = useState(task?.title ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [task]);

  const trimmed = title.trim();
  const canSubmit = Boolean(
    task && trimmed && trimmed !== task.title.trim() && !isPending,
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!task || !canSubmit) return;
    try {
      await updateTaskTitle({ ...task, title: trimmed });
      onClose();
    } catch {
      toast.error(t("tasks:rename.saveError"));
    }
  };

  return (
    <Dialog
      open={Boolean(task)}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
    >
      <DialogPopup
        initialFocus={inputRef}
        finalFocus={() => returnFocus?.() || true}
        className="max-w-md overflow-hidden p-0"
      >
        <form onSubmit={handleSubmit}>
          <DialogHeader className="pb-4">
            <DialogTitle className="text-base">
              {t("tasks:rename.title")}
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 pb-6">
            <Input
              ref={inputRef}
              value={title}
              onChange={(event) =>
                setTitle(stripLineBreaks(event.target.value))
              }
              onKeyDown={(event) => {
                if (
                  (event.key === "Escape" || event.key === "Enter") &&
                  isComposing(event.nativeEvent)
                ) {
                  if (event.key === "Escape") event.stopPropagation();
                  if (event.key === "Enter") event.preventDefault();
                }
              }}
              placeholder={t("tasks:rename.placeholder")}
              aria-label={t("tasks:rename.placeholder")}
              disabled={isPending}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={onClose}
            >
              {t("common:actions.cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {t("tasks:rename.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

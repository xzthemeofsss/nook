import { MAX_EXECUTION_MACHINE_LENGTH } from "@kaneo/permissions";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useUpdateTaskMachine } from "@/hooks/mutations/task/use-update-task-machine";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";

type TaskMachinePopoverProps = {
  taskId: string;
  projectId: string;
  machineName: string | null;
  children: ReactNode;
};

export function TaskMachinePopover({
  taskId,
  projectId,
  machineName,
  children,
}: TaskMachinePopoverProps) {
  const { t } = useTranslation();
  const { canUpdateTasks } = useWorkspacePermission();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(machineName ?? "");
  const { mutateAsync: updateMachine, isPending } = useUpdateTaskMachine();

  useEffect(() => {
    if (open) {
      setValue(machineName ?? "");
    }
  }, [open, machineName]);

  if (!canUpdateTasks()) return <>{children}</>;

  const save = async (next: string | null) => {
    try {
      await updateMachine({
        taskId,
        projectId,
        executionMachine: next,
      });
      setOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("tasks:machine.updateError"),
      );
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    void save(trimmed || null);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="space-y-1">
            <label
              htmlFor={`task-machine-${taskId}`}
              className="text-xs font-medium text-foreground"
            >
              {t("tasks:machine.label")}
            </label>
            <Input
              id={`task-machine-${taskId}`}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={t("tasks:machine.placeholder")}
              maxLength={MAX_EXECUTION_MACHINE_LENGTH}
              disabled={isPending}
              autoFocus
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            {machineName ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={isPending}
                onClick={() => void save(null)}
              >
                {t("tasks:machine.clear")}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" size="xs" disabled={isPending}>
              {t("common:actions.save")}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

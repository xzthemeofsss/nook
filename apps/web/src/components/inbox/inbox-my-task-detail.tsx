import { ArrowLeft, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DueDateText } from "@/components/my-work/due-date-text";
import { Button } from "@/components/ui/button";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import { InboxTask } from "./inbox-task";

type InboxMyTaskDetailProps = {
  task: AssignedTask;
  workspaceId: string;
  onBack: () => void;
};

export function InboxMyTaskDetail({
  task,
  workspaceId,
  onBack,
}: InboxMyTaskDetailProps) {
  const { t } = useTranslation();
  const ticketId =
    task.number == null
      ? task.projectSlug
      : `${task.projectSlug}-${task.number}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header
        data-slot="page-header"
        className="flex h-(--header-height) shrink-0 items-center justify-between gap-2 border-b border-border/80 ps-(--data-gutter) pe-4"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="xs"
            onClick={onBack}
            className="text-muted-foreground lg:hidden"
          >
            <ArrowLeft />
            {t("notifications:inbox.back")}
          </Button>
          <span className="hidden truncate text-muted-foreground text-xs lg:inline">
            {task.projectName} / {ticketId}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <DueDateText dueDate={task.dueDate} className="shrink-0" />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onBack}
            title={t("common:actions.close")}
            className="hidden text-muted-foreground hover:text-foreground lg:inline-flex"
          >
            <X aria-hidden="true" />
            <span className="sr-only">{t("common:actions.close")}</span>
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
          <InboxTask key={task.id} taskId={task.id} workspaceId={workspaceId} />
        </div>
      </div>
    </div>
  );
}

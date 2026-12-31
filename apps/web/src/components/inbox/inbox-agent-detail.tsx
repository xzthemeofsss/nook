import { ArrowLeft, ArrowUpRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { WorkspaceT3CodeRunItem } from "@/fetchers/t3-code-integration/types";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import {
  getT3SessionVisualState,
  isKnownT3ThreadStatus,
  normalizeT3StatusSummary,
  openT3CodeUrl,
  resolveWorkspaceRunDesktopUrl,
} from "@/lib/t3-code";
import { InboxTask } from "./inbox-task";

type InboxAgentDetailProps = {
  run: WorkspaceT3CodeRunItem;
  workspaceId: string;
  onBack: () => void;
};

export function InboxAgentDetail({
  run,
  workspaceId,
  onBack,
}: InboxAgentDetailProps) {
  const { t } = useTranslation();
  const visual = isKnownT3ThreadStatus(run.t3Status)
    ? getT3SessionVisualState(run.t3Status)
    : null;
  const statusLabel = isKnownT3ThreadStatus(run.t3Status)
    ? t(`settings:t3CodeIntegration.statuses.${run.t3Status}`)
    : run.t3Status;
  const summary = normalizeT3StatusSummary(run.statusSummary);
  const ticketId =
    run.taskNumber != null
      ? `${run.projectSlug}-${run.taskNumber}`
      : run.projectSlug;
  const machine = run.machineName ?? run.taskExecutionMachine;
  const metaParts = [
    statusLabel,
    machine,
    run.model ?? run.providerInstanceId,
  ].filter(Boolean);

  const handleOpenThread = () => {
    openT3CodeUrl(resolveWorkspaceRunDesktopUrl(run));
  };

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
            {run.projectName} / {ticketId} ·{" "}
            <time
              dateTime={run.updatedAt}
              title={formatDateTime(run.updatedAt)}
            >
              {formatRelativeTime(run.updatedAt)}
            </time>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleOpenThread}
            className="h-6 gap-1 px-2 text-[11.5px]"
          >
            <span>{t("notifications:inbox.agent.openThread")}</span>
            <ArrowUpRight aria-hidden="true" className="size-3" />
          </Button>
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
          <div className="flex items-start gap-2.5 rounded-[8px] border border-border/70 bg-muted/40 px-3 py-2.5">
            <span
              aria-hidden="true"
              className={cn(
                "mt-1.5 size-2 shrink-0 rounded-full",
                visual?.dotClassName ?? "bg-muted-foreground/50",
              )}
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-medium text-[13px] text-foreground">
                {metaParts.join(" · ")}
              </p>
              {summary && (
                <p
                  className={cn(
                    "text-[13px]",
                    visual?.summaryClassName ?? "text-muted-foreground",
                  )}
                >
                  {summary}
                </p>
              )}
            </div>
          </div>

          <InboxTask
            key={run.taskId}
            taskId={run.taskId}
            workspaceId={workspaceId}
          />
        </div>
      </div>
    </div>
  );
}

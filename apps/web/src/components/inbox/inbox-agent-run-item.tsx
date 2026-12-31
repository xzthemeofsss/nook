import { useTranslation } from "react-i18next";
import type { WorkspaceT3CodeRunItem } from "@/fetchers/t3-code-integration/types";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import {
  getT3SessionVisualState,
  isKnownT3ThreadStatus,
  normalizeT3StatusSummary,
} from "@/lib/t3-code";

type InboxAgentRunItemProps = {
  run: WorkspaceT3CodeRunItem;
  isSelected: boolean;
  onSelect: (run: WorkspaceT3CodeRunItem) => void;
};

export function InboxAgentRunItem({
  run,
  isSelected,
  onSelect,
}: InboxAgentRunItemProps) {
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
  const isAttention =
    run.t3Status === "waiting" ||
    run.t3Status === "failed" ||
    run.t3Status === "interrupted";

  return (
    <li>
      <button
        type="button"
        data-agent-run-id={run.id}
        data-run-status={run.t3Status}
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect(run)}
        className={cn(
          "flex min-h-14 w-full cursor-pointer items-start gap-2.5 rounded-[8px] px-(--row-inset) py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          isSelected ? "bg-selected" : "hover:bg-accent/55",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full",
            visual?.dotClassName ?? "bg-muted-foreground/50",
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {ticketId}
            </span>
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-[13px]",
                isAttention
                  ? "font-medium text-foreground"
                  : "text-foreground/90",
              )}
            >
              {run.taskTitle}
            </span>
            {machine ? (
              <span className="shrink-0 text-[11px] text-muted-foreground">
                {machine}
              </span>
            ) : (
              <time
                dateTime={run.updatedAt}
                title={formatDateTime(run.updatedAt)}
                className="shrink-0 text-muted-foreground text-[11.5px] tabular-nums"
              >
                {formatRelativeTime(run.updatedAt)}
              </time>
            )}
          </span>
          <span className="flex items-center gap-1.5 text-xs">
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                isAttention && visual
                  ? visual.summaryClassName
                  : "text-muted-foreground",
              )}
            >
              {summary ? `${statusLabel} · ${summary}` : statusLabel}
            </span>
            {machine && (
              <time
                dateTime={run.updatedAt}
                title={formatDateTime(run.updatedAt)}
                className="shrink-0 text-muted-foreground/80 text-[11px] tabular-nums"
              >
                {formatRelativeTime(run.updatedAt)}
              </time>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

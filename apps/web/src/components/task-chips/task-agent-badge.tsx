import { type AgentKind, normalizeAgentKind } from "@kaneo/permissions";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getTaskT3CodeLinks } from "@/fetchers/t3-code-integration/task-links";
import type { T3CodeTaskLink } from "@/fetchers/t3-code-integration/types";
import { cn } from "@/lib/cn";
import {
  formatT3SessionTooltip,
  getT3SessionVisualState,
  isKnownT3ThreadStatus,
  normalizeT3StatusSummary,
  selectPrimaryT3CodeSession,
} from "@/lib/t3-code";
import type Task from "@/types/task";
import { AssigneeButton } from "./assignee-button";
import { TaskT3CodeButton } from "./t3-code-button";

type TaskAgentBadgeProps = {
  task: Task;
  workspaceId: string;
  projectSlug?: string;
  showAssignees: boolean;
  assigneeName: string | null | undefined;
  assigneeImage: string | null | undefined;
  assigneeIsAgent?: boolean;
  assigneeAgentKind?: AgentKind | null;
  executionMachine?: string | null;
  avatarClassName?: string;
  avatarFallbackClassName?: string;
  badgeRingClassName?: string;
  t3ButtonClassName?: string;
  className?: string;
};

export function TaskAgentBadge({
  task,
  workspaceId,
  projectSlug,
  showAssignees,
  assigneeName,
  assigneeImage,
  assigneeIsAgent,
  assigneeAgentKind,
  executionMachine,
  avatarClassName,
  avatarFallbackClassName,
  badgeRingClassName,
  t3ButtonClassName,
  className,
}: TaskAgentBadgeProps) {
  const { t } = useTranslation();
  const { data: cachedBoundLinks } = useQuery<T3CodeTaskLink[]>({
    queryKey: ["t3-code-task-links", task.id],
    queryFn: () => getTaskT3CodeLinks(task.id),
    enabled: false,
  });

  const effectiveBoundLinks = cachedBoundLinks ?? task.t3CodeLinks;
  const primarySession = selectPrimaryT3CodeSession(effectiveBoundLinks);
  const resolvedKind = normalizeAgentKind(
    assigneeAgentKind ?? task.assigneeAgentKind,
  );
  const primaryStatus = isKnownT3ThreadStatus(primarySession?.t3Status)
    ? primarySession.t3Status
    : null;
  const primaryVisual = primaryStatus
    ? getT3SessionVisualState(primaryStatus)
    : null;

  // When the task is assigned to T3 and has a live bound session, show an
  // unmistakable status ring directly around the T3 avatar + instant hover tooltip.
  const showStatusRing =
    showAssignees &&
    Boolean(task.userId) &&
    resolvedKind === "t3" &&
    Boolean(primarySession && primaryStatus && primaryVisual);

  if (showStatusRing && primarySession && primaryStatus && primaryVisual) {
    const statusLabel = t(
      `settings:t3CodeIntegration.statuses.${primaryStatus}`,
    );
    const machine = primarySession.machineName ?? executionMachine;
    const summary = normalizeT3StatusSummary(primarySession.statusSummary);
    const sessionCount = effectiveBoundLinks?.length ?? 1;
    const title = formatT3SessionTooltip({
      baseLabel: assigneeName || t("tasks:assignee.label"),
      statusLabel,
      machineName: machine,
      statusSummary: summary,
      sessionCount,
    });

    return (
      <div className={cn("flex shrink-0 items-center", className)}>
        <TooltipProvider delay={150}>
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex shrink-0" />}>
              <AssigneeButton
                task={task}
                workspaceId={workspaceId}
                name={assigneeName}
                image={assigneeImage}
                isAgent={assigneeIsAgent}
                agentKind={assigneeAgentKind}
                machineName={executionMachine}
                t3Status={primaryStatus}
                titleOverride={title}
                avatarClassName={avatarClassName}
                avatarFallbackClassName={avatarFallbackClassName}
                badgeRingClassName={badgeRingClassName}
              />
            </TooltipTrigger>
            <TooltipPopup side="top" align="end" className="max-w-64">
              <div className="flex flex-col gap-0.5 py-0.5">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      primaryVisual.dotClassName,
                    )}
                  />
                  <span>{statusLabel}</span>
                  {machine && (
                    <span className="font-normal text-muted-foreground">
                      · {machine}
                    </span>
                  )}
                  {sessionCount > 1 && (
                    <span className="font-normal text-muted-foreground tabular-nums">
                      ×{sessionCount}
                    </span>
                  )}
                </div>
                {summary && (
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {summary}
                  </p>
                )}
              </div>
            </TooltipPopup>
          </Tooltip>
        </TooltipProvider>
      </div>
    );
  }

  return (
    <div className={cn("flex shrink-0 items-center gap-2.5", className)}>
      <TaskT3CodeButton
        task={task}
        workspaceId={workspaceId}
        projectSlug={projectSlug}
        assigneeAgentKind={assigneeAgentKind}
        className={t3ButtonClassName}
      />
      {showAssignees && (
        <AssigneeButton
          task={task}
          workspaceId={workspaceId}
          name={assigneeName}
          image={assigneeImage}
          isAgent={assigneeIsAgent}
          agentKind={assigneeAgentKind}
          machineName={executionMachine}
          avatarClassName={avatarClassName}
          avatarFallbackClassName={avatarFallbackClassName}
          badgeRingClassName={badgeRingClassName}
        />
      )}
    </div>
  );
}

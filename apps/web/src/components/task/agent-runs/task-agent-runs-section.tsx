import {
  Bot,
  ChevronRight,
  ExternalLink as ExternalLinkIcon,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { SectionAddButton } from "@/components/task/sections/section-add-button";
import { SectionHeader } from "@/components/task/sections/section-header";
import { LinkT3ThreadDialog } from "@/components/task/t3-code-links/link-t3-thread-dialog";
import { T3StatusBadge } from "@/components/task/t3-code-links/t3-status-badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type {
  CreateT3CodeTaskLinkInput,
  T3CodeTaskLink,
  T3ThreadStatus,
} from "@/fetchers/t3-code-integration/types";
import useDeleteExternalLink from "@/hooks/mutations/external-link/use-delete-external-link";
import { useT3CodeIntegration } from "@/hooks/queries/t3-code-integration/use-t3-code-integration";
import { useTaskT3CodeLinks } from "@/hooks/queries/t3-code-integration/use-task-t3-code-links";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import {
  collectTaskAgentRuns,
  type TaskAgentRunRecord,
} from "@/lib/agent-runs/task-agent-runs";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast";
import type { ExternalLink } from "@/types/external-link";

const QUICK_STATUS_OPTIONS: readonly T3ThreadStatus[] = [
  "running",
  "waiting",
  "completed",
  "settled",
  "failed",
  "cancelled",
] as const;

type TaskAgentRunsSectionProps = {
  taskId: string;
  projectId: string;
  externalLinks?: readonly ExternalLink[];
};

function formatRunMeta(run: TaskAgentRunRecord): string | null {
  const kindLabel = AGENT_KIND_META[run.agentKind].label;
  const parts = [run.agentName || kindLabel, run.machineName, run.model].filter(
    Boolean,
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function TaskAgentRunsSection({
  taskId,
  projectId,
  externalLinks = [],
}: TaskAgentRunsSectionProps) {
  const { t } = useTranslation();
  const { canUpdateTasks } = useWorkspacePermission();
  const canEdit = canUpdateTasks();
  const [isOpen, setIsOpen] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: projectConnection } = useT3CodeIntegration(projectId);
  const {
    data: t3Links = [],
    isLoading,
    createLink,
    updateLink,
    deleteLink,
  } = useTaskT3CodeLinks(taskId, projectId);
  const deleteExternalLink = useDeleteExternalLink();

  const runs = useMemo(
    () => collectTaskAgentRuns({ t3Links, externalLinks }),
    [t3Links, externalLinks],
  );

  if (!isLoading && !projectConnection && runs.length === 0) {
    return null;
  }

  const handleCreateT3Link = async (input: CreateT3CodeTaskLinkInput) => {
    try {
      const result = await createLink.mutateAsync(input);
      if (result.taskStatusSyncedTo) {
        toast.success(
          t("tasks:t3CodeLinks.linkedAndSynced", {
            status: result.taskStatusSyncedTo,
          }),
        );
      } else {
        toast.success(t("tasks:t3CodeLinks.linked"));
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:t3CodeLinks.linkError"),
      );
      throw error;
    }
  };

  const handleStatusChange = async (
    link: T3CodeTaskLink,
    nextStatus: T3ThreadStatus,
  ) => {
    if (nextStatus === link.t3Status) return;
    try {
      const result = await updateLink.mutateAsync({
        linkId: link.id,
        data: {
          t3Status: nextStatus,
          syncTaskStatus: projectConnection?.autoSyncStatus ?? true,
        },
      });
      if (result.taskStatusSyncedTo) {
        toast.success(
          t("tasks:t3CodeLinks.statusSynced", {
            status: result.taskStatusSyncedTo,
          }),
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:t3CodeLinks.updateError"),
      );
    }
  };

  const handleUnlink = async (run: TaskAgentRunRecord) => {
    try {
      if (run.t3Link) {
        await deleteLink.mutateAsync(run.t3Link.id);
      } else if (run.externalLinkId) {
        await deleteExternalLink.mutateAsync({
          id: run.externalLinkId,
          taskId,
        });
      } else {
        return;
      }
      toast.success(t("tasks:t3CodeLinks.unlinked"));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:t3CodeLinks.unlinkError"),
      );
    }
  };

  return (
    <>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <section data-task-agent-runs="true" className="flex flex-col gap-1.5">
          <SectionHeader
            title={
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  data-task-action="agentRuns"
                  className="flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Bot className="size-3.5 text-muted-foreground" />
                  {t("tasks:agentRuns.title")}
                  {!isOpen && (
                    <ChevronRight
                      aria-hidden="true"
                      className="size-3 text-muted-foreground"
                    />
                  )}
                </button>
              </CollapsibleTrigger>
            }
            meta={
              runs.length > 0 && (
                <span className="text-muted-foreground text-xs tabular-nums">
                  {runs.length}
                </span>
              )
            }
            action={
              canEdit &&
              projectConnection && (
                <SectionAddButton
                  data-task-action="addAgentRun"
                  aria-label={t("tasks:agentRuns.linkSession")}
                  title={t("tasks:agentRuns.linkSession")}
                  onClick={() => setDialogOpen(true)}
                />
              )
            }
          />

          <CollapsibleContent>
            {isLoading ? null : runs.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                {runs.map((run) => {
                  const metaLabel = formatRunMeta(run);
                  const kindMeta = AGENT_KIND_META[run.agentKind];
                  const t3Link = run.t3Link;
                  const statusOptions = t3Link
                    ? QUICK_STATUS_OPTIONS.includes(t3Link.t3Status)
                      ? QUICK_STATUS_OPTIONS
                      : ([t3Link.t3Status, ...QUICK_STATUS_OPTIONS] as const)
                    : [];

                  return (
                    <div
                      key={run.id}
                      data-agent-kind={run.agentKind}
                      className="group flex items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/20 px-2.5 py-2"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <a
                          href={run.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-[13px] font-medium text-foreground/90 outline-none hover:text-foreground focus-visible:underline"
                        >
                          <AgentKindIcon
                            kind={run.agentKind}
                            className={cn(
                              "size-3.5 shrink-0",
                              kindMeta.entryIconClassName,
                            )}
                          />
                          <span className="truncate">{run.title}</span>
                          <ExternalLinkIcon
                            aria-hidden="true"
                            className="size-3 shrink-0 text-muted-foreground"
                          />
                        </a>
                        {(metaLabel || run.statusSummary) && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            {metaLabel && <span>{metaLabel}</span>}
                            {run.statusSummary && (
                              <span className="truncate">
                                {run.statusSummary}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {t3Link ? (
                          canEdit ? (
                            <select
                              aria-label={t(
                                "tasks:t3CodeLinks.changeStatusFor",
                                { thread: run.title },
                              )}
                              className="h-6 rounded-full border border-border bg-background px-2 text-[11px] font-medium"
                              value={t3Link.t3Status}
                              disabled={updateLink.isPending}
                              onChange={(event) =>
                                void handleStatusChange(
                                  t3Link,
                                  event.target.value as T3ThreadStatus,
                                )
                              }
                            >
                              {statusOptions.map((status) => (
                                <option key={status} value={status}>
                                  {t(
                                    `settings:t3CodeIntegration.statuses.${status}`,
                                  )}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <T3StatusBadge status={t3Link.t3Status} />
                          )
                        ) : (
                          <span className="inline-flex h-5 items-center rounded-full border border-border/80 bg-background/80 px-2 text-[11px] font-medium text-muted-foreground">
                            {kindMeta.label}
                          </span>
                        )}

                        {canEdit && (t3Link || run.externalLinkId) && (
                          <button
                            type="button"
                            aria-label={t("tasks:agentRuns.unlink", {
                              session: run.title,
                            })}
                            disabled={
                              deleteLink.isPending ||
                              deleteExternalLink.isPending
                            }
                            onClick={() => void handleUnlink(run)}
                            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 disabled:pointer-events-none"
                          >
                            <X aria-hidden="true" className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="px-2 py-1 text-muted-foreground text-xs">
                {t("tasks:agentRuns.empty")}
              </p>
            )}
          </CollapsibleContent>
        </section>
      </Collapsible>

      <LinkT3ThreadDialog
        open={dialogOpen && canEdit}
        pending={createLink.isPending}
        projectConnection={projectConnection}
        onOpenChange={setDialogOpen}
        onSubmit={handleCreateT3Link}
      />
    </>
  );
}

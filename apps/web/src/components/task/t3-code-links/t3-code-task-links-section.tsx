import { Bot, ChevronRight, ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { T3CodeIcon } from "@/components/icons/t3-code-icon";
import { SectionAddButton } from "@/components/task/sections/section-add-button";
import { SectionHeader } from "@/components/task/sections/section-header";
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
import { useT3CodeIntegration } from "@/hooks/queries/t3-code-integration/use-t3-code-integration";
import { useTaskT3CodeLinks } from "@/hooks/queries/t3-code-integration/use-task-t3-code-links";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import { LinkT3ThreadDialog } from "./link-t3-thread-dialog";
import { T3StatusBadge } from "./t3-status-badge";

const QUICK_STATUS_OPTIONS: readonly T3ThreadStatus[] = [
  "running",
  "waiting",
  "completed",
  "settled",
  "failed",
  "cancelled",
] as const;

type T3CodeTaskLinksSectionProps = {
  taskId: string;
  projectId: string;
};

function formatAgentLabel(link: T3CodeTaskLink): string | null {
  const parts = [
    link.nookAgentName,
    link.machineName,
    link.model ?? link.providerInstanceId,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function T3CodeTaskLinksSection({
  taskId,
  projectId,
}: T3CodeTaskLinksSectionProps) {
  const { t } = useTranslation();
  const { canUpdateTasks } = useWorkspacePermission();
  const canEdit = canUpdateTasks();
  const [isOpen, setIsOpen] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: projectConnection } = useT3CodeIntegration(projectId);
  const {
    data: links = [],
    isLoading,
    createLink,
    updateLink,
    deleteLink,
  } = useTaskT3CodeLinks(taskId, projectId);

  if (!isLoading && !projectConnection && links.length === 0) {
    return null;
  }

  const handleCreate = async (input: CreateT3CodeTaskLinkInput) => {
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

  const handleUnlink = async (link: T3CodeTaskLink) => {
    try {
      await deleteLink.mutateAsync(link.id);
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
        <section className="flex flex-col gap-1.5">
          <SectionHeader
            title={
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  data-task-action="t3CodeLinks"
                  className="flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <T3CodeIcon className="size-3.5 text-muted-foreground" />
                  {t("tasks:t3CodeLinks.title")}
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
              links.length > 0 && (
                <span className="text-muted-foreground text-xs tabular-nums">
                  {links.length}
                </span>
              )
            }
            action={
              canEdit && (
                <SectionAddButton
                  data-task-action="addT3CodeLink"
                  aria-label={t("tasks:t3CodeLinks.linkThread")}
                  title={t("tasks:t3CodeLinks.linkThread")}
                  onClick={() => setDialogOpen(true)}
                />
              )
            }
          />

          <CollapsibleContent>
            {isLoading ? null : links.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                {links.map((link) => {
                  const agentLabel = formatAgentLabel(link);
                  const statusOptions = QUICK_STATUS_OPTIONS.includes(
                    link.t3Status,
                  )
                    ? QUICK_STATUS_OPTIONS
                    : ([link.t3Status, ...QUICK_STATUS_OPTIONS] as const);

                  return (
                    <div
                      key={link.id}
                      className="group flex items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/20 px-2.5 py-2"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <a
                          href={link.t3ThreadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-[13px] font-medium text-foreground/90 outline-none hover:text-foreground focus-visible:underline"
                        >
                          <span className="truncate">
                            {link.t3ThreadTitle || link.t3ThreadId}
                          </span>
                          <ExternalLink
                            aria-hidden="true"
                            className="size-3 shrink-0 text-muted-foreground"
                          />
                        </a>
                        {(agentLabel || link.statusSummary) && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            {agentLabel && (
                              <span className="inline-flex items-center gap-1">
                                <Bot className="size-3 shrink-0" />
                                {agentLabel}
                              </span>
                            )}
                            {link.statusSummary && (
                              <span className="truncate">
                                {link.statusSummary}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {canEdit ? (
                          <select
                            aria-label={t("tasks:t3CodeLinks.changeStatusFor", {
                              thread: link.t3ThreadTitle || link.t3ThreadId,
                            })}
                            className="h-6 rounded-full border border-border bg-background px-2 text-[11px] font-medium"
                            value={link.t3Status}
                            disabled={updateLink.isPending}
                            onChange={(event) =>
                              void handleStatusChange(
                                link,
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
                          <T3StatusBadge status={link.t3Status} />
                        )}

                        {canEdit && (
                          <button
                            type="button"
                            aria-label={t("tasks:t3CodeLinks.unlink", {
                              thread: link.t3ThreadTitle || link.t3ThreadId,
                            })}
                            disabled={deleteLink.isPending}
                            onClick={() => void handleUnlink(link)}
                            className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 disabled:pointer-events-none"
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
                {t("tasks:t3CodeLinks.empty")}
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
        onSubmit={handleCreate}
      />
    </>
  );
}

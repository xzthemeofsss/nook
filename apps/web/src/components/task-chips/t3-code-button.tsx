import { type AgentKind, normalizeAgentKind } from "@kaneo/permissions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRightIcon, CopyIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { T3CodeIcon, T3CodeWordmark } from "@/components/icons/t3-code-icon";
import type { GithubIntegration } from "@/fetchers/github-integration/get-github-integration";
import type { GitlabIntegration } from "@/fetchers/gitlab-integration/get-gitlab-integration";
import type getProjects from "@/fetchers/project/get-projects";
import { getT3CodeConnection } from "@/fetchers/t3-code-integration/connection";
import { getTaskT3CodeLinks } from "@/fetchers/t3-code-integration/task-links";
import type {
  T3CodeConnection,
  T3CodeTaskLink,
} from "@/fetchers/t3-code-integration/types";
import getTask from "@/fetchers/task/get-task";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import {
  buildAgentCliCommand,
  findBoundAgentSessionLink,
  resolveTaskEntryAgentKind,
} from "@/lib/agent-launch";
import { cn } from "@/lib/cn";
import { generateLink } from "@/lib/generate-link";
import {
  buildT3CodePrompt,
  findLinkedT3CodeThread,
  formatT3SessionTooltip,
  getT3SessionVisualState,
  isKnownT3ThreadStatus,
  launchT3CodeTarget,
  resolveT3CodeLaunchTarget,
  resolveT3CodeRepository,
  selectPrimaryT3CodeSession,
} from "@/lib/t3-code";
import { getTaskPath } from "@/lib/task-link";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";
import { stopCardEvents } from "./stop-card-events";

const PREFETCH_FRESH_MS = 30_000;

type TaskT3CodeButtonProps = {
  task: Task;
  workspaceId: string;
  projectSlug?: string;
  assigneeAgentKind?: AgentKind | null;
  className?: string;
};

export function TaskT3CodeButton({
  task,
  workspaceId,
  projectSlug,
  assigneeAgentKind,
  className,
}: TaskT3CodeButtonProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: workspace } = useActiveWorkspace();
  const [isLaunching, setIsLaunching] = useState(false);

  // Subscribe to cache updates without issuing per-card network requests on mount.
  const { data: cachedBoundLinks } = useQuery<T3CodeTaskLink[]>({
    queryKey: ["t3-code-task-links", task.id],
    queryFn: () => getTaskT3CodeLinks(task.id),
    enabled: false,
  });
  const { data: cachedConnection } = useQuery<T3CodeConnection | null>({
    queryKey: ["t3-code-integration", task.projectId],
    queryFn: () => getT3CodeConnection(task.projectId),
    enabled: false,
  });

  const effectiveBoundLinks = cachedBoundLinks ?? task.t3CodeLinks;
  const primaryT3Session = selectPrimaryT3CodeSession(effectiveBoundLinks);
  const primaryT3Status = isKnownT3ThreadStatus(primaryT3Session?.t3Status)
    ? primaryT3Session.t3Status
    : null;
  const primaryT3Visual = primaryT3Status
    ? getT3SessionVisualState(primaryT3Status)
    : null;
  const boundSessionCount = effectiveBoundLinks?.length ?? 0;
  const resolvedAssigneeKind = normalizeAgentKind(
    assigneeAgentKind ?? task.assigneeAgentKind,
  );

  const hasLinkedThread =
    (effectiveBoundLinks?.length ?? 0) > 0 ||
    findLinkedT3CodeThread({
      externalLinks: task.externalLinks,
      boundSessions: effectiveBoundLinks,
      defaultEnvironmentId: cachedConnection?.environmentId ?? null,
    }) !== null;

  const boundExternalSession = findBoundAgentSessionLink(
    task.externalLinks,
    resolvedAssigneeKind && resolvedAssigneeKind !== "t3"
      ? resolvedAssigneeKind
      : null,
  );

  const entryKind = resolveTaskEntryAgentKind({
    assigneeAgentKind: resolvedAssigneeKind,
    hasBoundT3Thread: hasLinkedThread,
    boundExternalSession,
  });
  const kindMeta = AGENT_KIND_META[entryKind];
  const hasBoundSession =
    entryKind === "t3"
      ? hasLinkedThread
      : boundExternalSession?.kind === entryKind;

  const label =
    entryKind === "t3"
      ? hasLinkedThread
        ? t("tasks:t3Code.openThread")
        : t("tasks:t3Code.run")
      : hasBoundSession
        ? t("tasks:agentEntry.openSession", { agent: kindMeta.label })
        : t("tasks:agentEntry.run", { agent: kindMeta.label });

  const runPrefix = t("tasks:t3Code.cardRunPrefix");
  const runSuffix = t("tasks:t3Code.cardRunSuffix");
  const sessionLabel = t("tasks:t3Code.cardSession");
  const primaryStatusLabel = primaryT3Status
    ? t(`settings:t3CodeIntegration.statuses.${primaryT3Status}`)
    : null;
  const buttonTitle =
    entryKind === "t3" && hasLinkedThread && primaryStatusLabel
      ? formatT3SessionTooltip({
          baseLabel: label,
          statusLabel: primaryStatusLabel,
          machineName: primaryT3Session?.machineName ?? task.executionMachine,
          statusSummary: primaryT3Session?.statusSummary,
          sessionCount: boundSessionCount,
        })
      : label;

  const prefetchT3CodeData = useCallback(() => {
    void queryClient
      .prefetchQuery({
        queryKey: ["t3-code-task-links", task.id],
        queryFn: () => getTaskT3CodeLinks(task.id),
        staleTime: PREFETCH_FRESH_MS,
      })
      .catch(() => {});
    void queryClient
      .prefetchQuery({
        queryKey: ["t3-code-integration", task.projectId],
        queryFn: () => getT3CodeConnection(task.projectId),
        staleTime: PREFETCH_FRESH_MS,
      })
      .catch(() => {});
  }, [queryClient, task.id, task.projectId]);

  const copyPromptToClipboard = useCallback(async (prompt: string) => {
    if (!prompt || typeof navigator === "undefined" || !navigator.clipboard) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(prompt);
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleLaunch = useCallback(async () => {
    if (isLaunching) return;
    setIsLaunching(true);
    try {
      if (entryKind !== "t3" && boundExternalSession?.kind === entryKind) {
        window.open(boundExternalSession.url, "_blank", "noopener,noreferrer");
        toast.message(
          t("tasks:agentEntry.openingSession", { agent: kindMeta.label }),
        );
        return;
      }

      let boundLinks = queryClient.getQueryData<T3CodeTaskLink[]>([
        "t3-code-task-links",
        task.id,
      ]);
      let connection = queryClient.getQueryData<T3CodeConnection | null>([
        "t3-code-integration",
        task.projectId,
      ]);
      let fullTask = queryClient.getQueryData<Task>(["task", task.id]);

      const fetches: Promise<unknown>[] = [];
      if (entryKind === "t3" && boundLinks === undefined) {
        fetches.push(
          queryClient
            .fetchQuery({
              queryKey: ["t3-code-task-links", task.id],
              queryFn: () => getTaskT3CodeLinks(task.id),
              staleTime: PREFETCH_FRESH_MS,
            })
            .then((result) => {
              boundLinks = result;
            })
            .catch(() => {
              boundLinks = undefined;
            }),
        );
      }
      if (entryKind === "t3" && connection === undefined) {
        fetches.push(
          queryClient
            .fetchQuery({
              queryKey: ["t3-code-integration", task.projectId],
              queryFn: () => getT3CodeConnection(task.projectId),
              staleTime: PREFETCH_FRESH_MS,
            })
            .then((result) => {
              connection = result;
            })
            .catch(() => {
              connection = null;
            }),
        );
      }
      if (
        ((task.descriptionDeferred && !task.description) ||
          (!hasBoundSession && task.acceptanceCriteria === undefined)) &&
        !fullTask
      ) {
        fetches.push(
          queryClient
            .fetchQuery({
              queryKey: ["task", task.id],
              queryFn: () => getTask(task.id),
              staleTime: PREFETCH_FRESH_MS,
            })
            .then((result) => {
              fullTask = result as Task;
            })
            .catch(() => {}),
        );
      }

      if (fetches.length > 0) {
        await Promise.all(fetches);
      }

      const resolvedWorkspaceId = workspace?.id || workspaceId;
      const workspaceProjects = queryClient.getQueryData<
        Awaited<ReturnType<typeof getProjects>>
      >(["projects", resolvedWorkspaceId]);
      const cachedBoard = queryClient.getQueryData<ProjectWithTasks>([
        "tasks",
        task.projectId,
      ]);
      const cachedGithub = queryClient.getQueryData<GithubIntegration | null>([
        "github-integration",
        task.projectId,
      ]);
      const cachedGitlab = queryClient.getQueryData<GitlabIntegration | null>([
        "gitlab-integration",
        task.projectId,
      ]);

      const projectFromList = workspaceProjects?.find(
        (item) => item.id === task.projectId,
      );
      const resolvedSlug =
        projectSlug ?? projectFromList?.slug ?? cachedBoard?.slug;
      const projectName = projectFromList?.name ?? cachedBoard?.name ?? null;
      const ticketId =
        resolvedSlug && task.number != null
          ? `${resolvedSlug}-${task.number}`
          : null;
      const taskPath = getTaskPath({
        workspaceId: resolvedWorkspaceId,
        workspace: workspace ?? { id: resolvedWorkspaceId },
        projectId: task.projectId,
        workspaceProjects,
        taskId: task.id,
        taskNumber: task.number,
        title: task.title,
      });

      const acceptanceCriteria =
        task.acceptanceCriteria ?? fullTask?.acceptanceCriteria ?? null;

      if (entryKind !== "t3") {
        const prompt = buildT3CodePrompt({
          ticketId,
          title: task.title,
          description: task.description ?? fullTask?.description ?? null,
          taskUrl: generateLink(taskPath),
          projectName,
          acceptanceCriteria,
        });
        const clipboardText =
          entryKind === "codex" || entryKind === "pi"
            ? buildAgentCliCommand(entryKind, prompt)
            : prompt;
        const copied = await copyPromptToClipboard(clipboardText);
        if (copied) {
          toast.message(
            entryKind === "codex" || entryKind === "pi"
              ? t("tasks:agentEntry.commandCopied", { agent: kindMeta.label })
              : t("tasks:agentEntry.promptCopied", { agent: kindMeta.label }),
            { icon: CopyIcon },
          );
        } else {
          toast.error(t("tasks:shortcuts.copyFailed"));
        }
        return;
      }

      const target = resolveT3CodeLaunchTarget({
        taskId: task.id,
        ticketId,
        title: task.title,
        description: task.description ?? fullTask?.description ?? null,
        taskUrl: generateLink(taskPath),
        projectName,
        repository: resolveT3CodeRepository({
          github: cachedGithub,
          gitlab: cachedGitlab,
        }),
        acceptanceCriteria,
        externalLinks: task.externalLinks,
        boundSessions: boundLinks ?? task.t3CodeLinks ?? [],
        defaultEnvironmentId: connection?.environmentId ?? null,
      });

      const result = launchT3CodeTarget(target, "desktop");
      if (result.ok) {
        toast.message(
          target.kind === "thread"
            ? t("tasks:t3Code.openingThread")
            : t("tasks:t3Code.opening"),
          {
            icon: T3CodeIcon,
            action: {
              label: t("tasks:t3Code.fallbackCopyPrompt"),
              onClick: () => {
                void copyPromptToClipboard(target.prompt).then((copied) => {
                  if (copied) {
                    toast.message(t("tasks:t3Code.promptCopied"), {
                      icon: CopyIcon,
                    });
                  } else {
                    toast.error(t("tasks:shortcuts.copyFailed"));
                  }
                });
              },
            },
          },
        );
        return;
      }

      const copied = await copyPromptToClipboard(target.prompt);
      if (copied) {
        toast.warning(t("tasks:t3Code.launchFailed"), { icon: CopyIcon });
      } else {
        toast.error(t("tasks:t3Code.launchFailedNoCopy"));
      }
    } finally {
      setIsLaunching(false);
    }
  }, [
    boundExternalSession,
    copyPromptToClipboard,
    entryKind,
    hasBoundSession,
    isLaunching,
    kindMeta.label,
    projectSlug,
    queryClient,
    t,
    task.acceptanceCriteria,
    task.description,
    task.descriptionDeferred,
    task.externalLinks,
    task.id,
    task.number,
    task.projectId,
    task.t3CodeLinks,
    task.title,
    workspace,
    workspaceId,
  ]);

  return (
    <button
      type="button"
      aria-label={label}
      title={buttonTitle}
      disabled={isLaunching}
      data-t3-bound={hasBoundSession ? "true" : "false"}
      data-t3-status={
        entryKind === "t3" ? (primaryT3Status ?? undefined) : undefined
      }
      data-agent-entry-kind={entryKind}
      className={cn(
        "relative -my-1 inline-flex h-6 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[5px] px-1.5 font-medium text-[11px] leading-none whitespace-nowrap outline-none transition-[opacity,background-color,color] duration-150 ease-out focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-board-card-ring disabled:opacity-50 [@media(hover:none)]:h-7",
        hasBoundSession
          ? entryKind === "t3" && primaryT3Visual
            ? primaryT3Visual.buttonClassName
            : "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/80"
          : cn(
              "pointer-events-none opacity-0 group-hover/card:pointer-events-auto group-hover/card:opacity-100 group-hover/row:pointer-events-auto group-hover/row:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100",
              kindMeta.entryRunClassName,
            ),
        className,
      )}
      {...stopCardEvents}
      onPointerEnter={entryKind === "t3" ? prefetchT3CodeData : undefined}
      onFocus={entryKind === "t3" ? prefetchT3CodeData : undefined}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.stopPropagation();
        }
      }}
      onClick={(event) => {
        event.stopPropagation();
        void handleLaunch();
      }}
    >
      {entryKind === "t3" ? (
        hasLinkedThread ? (
          <>
            {primaryT3Visual && (
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  primaryT3Visual.dotClassName,
                )}
              />
            )}
            <T3CodeWordmark className="h-[10px] w-[16px] shrink-0" />
            {primaryStatusLabel ? (
              <span>{primaryStatusLabel}</span>
            ) : (
              sessionLabel && <span>{sessionLabel}</span>
            )}
            {boundSessionCount > 1 && (
              <span className="tabular-nums opacity-75">
                ×{boundSessionCount}
              </span>
            )}
            <ArrowUpRightIcon className="-ml-0.5 size-3 shrink-0" />
          </>
        ) : (
          <>
            {runPrefix && <span>{runPrefix}</span>}
            <T3CodeWordmark className="h-[10px] w-[16px] shrink-0" />
            {runSuffix && <span>{runSuffix}</span>}
          </>
        )
      ) : hasBoundSession ? (
        <>
          <AgentKindIcon
            kind={entryKind}
            className={cn("size-3 shrink-0", kindMeta.entryIconClassName)}
          />
          <span>
            {kindMeta.label}
            {sessionLabel ? ` ${sessionLabel}` : ""}
          </span>
          <ArrowUpRightIcon className="-ml-0.5 size-3 shrink-0" />
        </>
      ) : (
        <>
          {runPrefix && <span>{runPrefix}</span>}
          <AgentKindIcon kind={entryKind} className="size-3 shrink-0" />
          <span>{kindMeta.label}</span>
          {runSuffix && <span>{runSuffix}</span>}
        </>
      )}
    </button>
  );
}

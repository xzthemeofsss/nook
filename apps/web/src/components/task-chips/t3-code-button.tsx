import { useQueryClient } from "@tanstack/react-query";
import { CopyIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { T3CodeIcon } from "@/components/icons/t3-code-icon";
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
import { cn } from "@/lib/cn";
import { generateLink } from "@/lib/generate-link";
import {
  findLinkedT3CodeThread,
  launchT3CodeTarget,
  resolveT3CodeLaunchTarget,
  resolveT3CodeRepository,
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
  className?: string;
};

export function TaskT3CodeButton({
  task,
  workspaceId,
  projectSlug,
  className,
}: TaskT3CodeButtonProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: workspace } = useActiveWorkspace();
  const [isLaunching, setIsLaunching] = useState(false);

  const cachedBoundLinks = queryClient.getQueryData<T3CodeTaskLink[]>([
    "t3-code-task-links",
    task.id,
  ]);
  const cachedConnection = queryClient.getQueryData<T3CodeConnection | null>([
    "t3-code-integration",
    task.projectId,
  ]);

  const hasKnownLinkedThread =
    findLinkedT3CodeThread({
      externalLinks: task.externalLinks,
      boundSessions: cachedBoundLinks,
      defaultEnvironmentId: cachedConnection?.environmentId ?? null,
    }) !== null;

  const label = hasKnownLinkedThread
    ? t("tasks:t3Code.openThread")
    : t("tasks:t3Code.run");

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
      if (boundLinks === undefined) {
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
              boundLinks = [];
            }),
        );
      }
      if (connection === undefined) {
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
      if (task.descriptionDeferred && !task.description && !fullTask) {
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
        externalLinks: task.externalLinks,
        boundSessions: boundLinks ?? [],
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
    copyPromptToClipboard,
    isLaunching,
    projectSlug,
    queryClient,
    t,
    task.description,
    task.descriptionDeferred,
    task.externalLinks,
    task.id,
    task.number,
    task.projectId,
    task.title,
    workspace,
    workspaceId,
  ]);

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={isLaunching}
      className={cn(
        "relative flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/75 outline-none transition-colors before:absolute before:-inset-1 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-board-card-ring disabled:opacity-50",
        className,
      )}
      {...stopCardEvents}
      onPointerEnter={prefetchT3CodeData}
      onFocus={prefetchT3CodeData}
      onClick={(event) => {
        event.stopPropagation();
        void handleLaunch();
      }}
    >
      <T3CodeIcon className="size-3.5" />
    </button>
  );
}

import { CopyIcon, ExternalLinkIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { T3CodeIcon } from "@/components/icons/t3-code-icon";
import { generateLink } from "@/lib/generate-link";
import {
  buildNewT3CodeLaunchTarget,
  launchT3CodeTarget,
  resolveT3CodeLaunchTarget,
  type T3CodeBoundSession,
  type T3CodeLaunchMode,
  type T3CodeLaunchTarget,
  type T3CodeLinkCandidate,
  type T3CodeThreadRef,
  type T3CodeThreadResolver,
} from "@/lib/t3-code";
import { getTaskPath } from "@/lib/task-link";
import { toast } from "@/lib/toast";

export type T3CodeTaskActionInput = {
  task:
    | {
        id: string;
        title: string;
        number?: number | null;
        description?: string | null;
        projectId: string;
        externalLinks?: readonly T3CodeLinkCandidate[] | null;
      }
    | null
    | undefined;
  workspaceId: string;
  workspace?: { id: string; slug?: string | null } | null;
  project?: { id: string; name?: string | null; slug?: string | null } | null;
  workspaceProjects?: { id: string; slug: string }[];
  externalLinks?: readonly T3CodeLinkCandidate[] | null;
  boundSessions?: readonly T3CodeBoundSession[] | null;
  defaultEnvironmentId?: string | null;
  repository?: string | null;
  linkedThread?: T3CodeThreadRef | null;
  resolveLinkedThread?: T3CodeThreadResolver;
};

export function useT3CodeTaskActions({
  task,
  workspaceId,
  workspace,
  project,
  workspaceProjects = [],
  externalLinks,
  boundSessions,
  defaultEnvironmentId,
  repository,
  linkedThread,
  resolveLinkedThread,
}: T3CodeTaskActionInput) {
  const { t } = useTranslation();

  const resolvedTargets = useMemo(() => {
    if (!task) return null;

    const projectSlug =
      project?.slug ??
      workspaceProjects.find((item) => item.id === task.projectId)?.slug;
    const ticketId =
      projectSlug && task.number != null
        ? `${projectSlug}-${task.number}`
        : null;
    const path = getTaskPath({
      workspaceId,
      workspace,
      projectId: task.projectId,
      workspaceProjects,
      taskId: task.id,
      taskNumber: task.number,
      title: task.title,
    });
    const context = {
      taskId: task.id,
      ticketId,
      title: task.title,
      description: task.description,
      taskUrl: generateLink(path),
      projectName: project?.name ?? null,
      repository: repository ?? null,
      externalLinks: externalLinks ?? task.externalLinks ?? [],
      boundSessions: boundSessions ?? null,
      defaultEnvironmentId: defaultEnvironmentId ?? null,
      linkedThread: linkedThread ?? null,
    };

    return {
      primaryTarget: resolveT3CodeLaunchTarget(context, {
        resolveLinkedThread,
      }),
      newThreadTarget: buildNewT3CodeLaunchTarget(context),
    };
  }, [
    task,
    project?.slug,
    project?.name,
    workspaceProjects,
    workspaceId,
    workspace,
    repository,
    externalLinks,
    boundSessions,
    defaultEnvironmentId,
    linkedThread,
    resolveLinkedThread,
  ]);

  const primaryTarget = resolvedTargets?.primaryTarget ?? null;
  const newThreadTarget = resolvedTargets?.newThreadTarget ?? null;
  const resolvedLinkedThread =
    primaryTarget?.kind === "thread" ? primaryTarget.thread : null;

  const writePromptToClipboard = useCallback(async (prompt: string) => {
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

  const copyPrompt = useCallback(async () => {
    const prompt = primaryTarget?.prompt;
    if (!prompt) return false;
    const copied = await writePromptToClipboard(prompt);
    if (copied) {
      toast.message(t("tasks:t3Code.promptCopied"), { icon: CopyIcon });
    } else {
      toast.error(t("tasks:shortcuts.copyFailed"));
    }
    return copied;
  }, [primaryTarget?.prompt, t, writePromptToClipboard]);

  const launchTarget = useCallback(
    (target: T3CodeLaunchTarget | null, mode: T3CodeLaunchMode) => {
      if (!target) return;
      const result = launchT3CodeTarget(target, mode);
      if (result.ok) {
        const message =
          mode === "web"
            ? t("tasks:t3Code.openingWeb")
            : target.kind === "thread"
              ? t("tasks:t3Code.openingThread")
              : t("tasks:t3Code.opening");
        toast.message(message, {
          icon: mode === "web" ? ExternalLinkIcon : T3CodeIcon,
          action: {
            label: t("tasks:t3Code.fallbackCopyPrompt"),
            onClick: () => {
              void copyPrompt();
            },
          },
        });
        return;
      }

      void writePromptToClipboard(target.prompt).then((copied) => {
        if (copied) {
          toast.warning(t("tasks:t3Code.launchFailed"), { icon: CopyIcon });
        } else {
          toast.error(t("tasks:t3Code.launchFailedNoCopy"));
        }
      });
    },
    [copyPrompt, t, writePromptToClipboard],
  );

  const launchPrimary = useCallback(() => {
    launchTarget(primaryTarget, "desktop");
  }, [launchTarget, primaryTarget]);

  const launchNewThread = useCallback(() => {
    launchTarget(newThreadTarget, "desktop");
  }, [launchTarget, newThreadTarget]);

  const openInWeb = useCallback(() => {
    launchTarget(primaryTarget, "web");
  }, [launchTarget, primaryTarget]);

  return {
    hasLinkedThread: resolvedLinkedThread !== null,
    linkedThread: resolvedLinkedThread,
    primaryTarget,
    newThreadTarget,
    launchPrimary,
    launchNewThread,
    openInWeb,
    copyPrompt,
  };
}

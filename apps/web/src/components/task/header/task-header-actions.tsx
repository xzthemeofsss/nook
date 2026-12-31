import type { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { GitBranch, Link2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { T3CodeIcon } from "@/components/icons/t3-code-icon";
import useExternalLinks from "@/hooks/queries/external-link/use-external-links";
import useGetGithubIntegration from "@/hooks/queries/github-integration/use-get-github-integration";
import useGetGitlabIntegration from "@/hooks/queries/gitlab-integration/use-get-gitlab-integration";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import { useT3CodeIntegration } from "@/hooks/queries/t3-code-integration/use-t3-code-integration";
import { useTaskT3CodeLinks } from "@/hooks/queries/t3-code-integration/use-task-t3-code-links";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useT3CodeTaskActions } from "@/hooks/use-t3-code-task-action";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import { resolveT3CodeRepository } from "@/lib/t3-code";
import type { ExternalLink } from "@/types/external-link";
import { HeaderIconButton } from "./header-icon-button";
import { TaskMoreMenu } from "./task-more-menu";
import { useTaskCopyActions } from "./use-task-copy-actions";

type TaskHeaderActionsProps = {
  taskId: string;
  projectId: string;
  workspaceId: string;
  deleteHandle: AlertDialogPrimitive.Handle<unknown>;
};

export function TaskHeaderActions({
  taskId,
  projectId,
  workspaceId,
  deleteHandle,
}: TaskHeaderActionsProps) {
  const { t } = useTranslation();
  const actions = useTaskCopyActions({ taskId, projectId, workspaceId });
  const { data: task } = useGetTask(taskId);
  const { data: project } = useGetProject({ id: projectId, workspaceId });
  const { data: workspace } = useActiveWorkspace();
  const { data: workspaceProjects = [] } = useGetProjects({ workspaceId });
  const { data: externalLinks = [] } = useExternalLinks(taskId);
  const { data: boundT3CodeLinks = [] } = useTaskT3CodeLinks(taskId, projectId);
  const { data: t3CodeConnection } = useT3CodeIntegration(projectId);
  const { data: github } = useGetGithubIntegration(projectId);
  const { data: gitlab } = useGetGitlabIntegration(projectId);

  const assigneeAgentKind = task?.assigneeAgentKind ?? null;

  const t3Code = useT3CodeTaskActions({
    task,
    workspaceId,
    workspace,
    project,
    workspaceProjects,
    externalLinks: externalLinks as ExternalLink[],
    boundSessions: boundT3CodeLinks,
    defaultEnvironmentId: t3CodeConnection?.environmentId ?? null,
    acceptanceCriteria: task?.acceptanceCriteria ?? null,
    assigneeAgentKind,
    repository: resolveT3CodeRepository({ github, gitlab }),
  });

  const activeKindMeta = AGENT_KIND_META[t3Code.activeAgentKind];
  const primaryLabel =
    t3Code.activeAgentKind === "t3"
      ? t3Code.hasLinkedThread
        ? t("tasks:t3Code.openThread")
        : t("tasks:t3Code.run")
      : t3Code.hasBoundSession
        ? t("tasks:agentEntry.openSession", { agent: activeKindMeta.label })
        : t("tasks:agentEntry.run", { agent: activeKindMeta.label });

  return (
    <div className="flex items-center gap-1.5">
      <HeaderIconButton
        label={primaryLabel}
        disabled={!t3Code.primaryTarget}
        onClick={t3Code.launchPrimary}
      >
        {t3Code.activeAgentKind === "t3" ? (
          <T3CodeIcon />
        ) : (
          <AgentKindIcon
            kind={t3Code.activeAgentKind}
            className={activeKindMeta.entryIconClassName}
          />
        )}
      </HeaderIconButton>
      <HeaderIconButton
        label={t("tasks:properties.copyTaskLink")}
        shortcutId="copyTaskUrl"
        onClick={actions.copyLink}
        className="max-sm:hidden"
      >
        <Link2 />
      </HeaderIconButton>
      <HeaderIconButton
        label={t("tasks:properties.copyTaskBranch")}
        shortcutId="copyBranchName"
        onClick={actions.copyBranch}
        className="max-sm:hidden"
      >
        <GitBranch />
      </HeaderIconButton>
      <TaskMoreMenu
        taskId={taskId}
        workspaceId={workspaceId}
        actions={actions}
        t3Code={t3Code}
        deleteHandle={deleteHandle}
      />
    </div>
  );
}

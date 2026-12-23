import type { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { GitBranch, Link2, SquareTerminal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useExternalLinks from "@/hooks/queries/external-link/use-external-links";
import useGetGithubIntegration from "@/hooks/queries/github-integration/use-get-github-integration";
import useGetGitlabIntegration from "@/hooks/queries/gitlab-integration/use-get-gitlab-integration";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useT3CodeTaskActions } from "@/hooks/use-t3-code-task-action";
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
  const { data: github } = useGetGithubIntegration(projectId);
  const { data: gitlab } = useGetGitlabIntegration(projectId);

  const t3Code = useT3CodeTaskActions({
    task,
    workspaceId,
    workspace,
    project,
    workspaceProjects,
    externalLinks: externalLinks as ExternalLink[],
    repository: resolveT3CodeRepository({ github, gitlab }),
  });

  const t3CodeLabel = t3Code.hasLinkedThread
    ? t("tasks:t3Code.openThread")
    : t("tasks:t3Code.run");

  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="xs"
              aria-label={t3CodeLabel}
              disabled={!t3Code.primaryTarget}
              onClick={t3Code.launchPrimary}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            />
          }
        >
          <SquareTerminal />
          <span className="max-sm:hidden">T3 Code</span>
        </TooltipTrigger>
        <TooltipContent>{t3CodeLabel}</TooltipContent>
      </Tooltip>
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

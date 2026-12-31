import type { ReactNode } from "react";
import { ArrowUpRightFromSquare, Link2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLinksAccordion } from "@/components/external-links/external-links-accordion";
import { PluginTaskPanels } from "@/components/plugins/plugin-task-panels";
import { Button } from "@/components/ui/button";
import { usePromoteSubtask } from "@/hooks/mutations/task/use-promote-subtask";
import useDeleteTaskRelation from "@/hooks/mutations/task-relation/use-delete-task-relation";
import useExternalLinks from "@/hooks/queries/external-link/use-external-links";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useGetTaskRelations from "@/hooks/queries/task-relation/use-get-task-relations";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast";
import type { ExternalLink } from "@/types/external-link";
import { TaskAcceptanceCriteria } from "./task-acceptance-criteria";
import { TaskActivity } from "./task-activity";
import TaskDescription from "./task-description";
import { TaskParentLink } from "./task-parent-link";
import { SubtaskLinkPicker } from "./subtask-link-picker";
import TaskRelations from "./task-relations";
import TaskSubtasks from "./task-subtasks";
import TaskTitle from "./task-title";
import { TaskTimeTracking } from "./task-time-tracking";
import { TaskAgentRunsSection } from "./agent-runs/task-agent-runs-section";

type TaskDetailsContentProps = {
  taskId: string | undefined;
  projectId: string;
  workspaceId: string;
  className?: string;
  properties?: ReactNode;
};

export default function TaskDetailsContent({
  taskId,
  projectId,
  workspaceId,
  className,
  properties,
}: TaskDetailsContentProps) {
  const { t } = useTranslation();
  const [isLinkingParent, setIsLinkingParent] = useState(false);
  const [showAcceptanceEditor, setShowAcceptanceEditor] = useState(false);
  const { data: task } = useGetTask(taskId ?? "");
  const acceptanceCriteria = task?.acceptanceCriteria ?? [];
  const hasAcceptanceCriteria = acceptanceCriteria.length > 0;
  const { data: externalLinks = [], isLoading: isLoadingExternalLinks } =
    useExternalLinks(taskId ?? "");
  const { data: relations = [] } = useGetTaskRelations(taskId ?? "");
  const { canUpdateTasks } = useWorkspacePermission();
  const { mutateAsync: deleteRelation, isPending: unlinkPending } =
    useDeleteTaskRelation(taskId ?? "");
  const { mutate: promoteSubtask, isPending: promotePending } =
    usePromoteSubtask();

  const parentRelations = relations.filter(
    (rel) => rel.relationType === "subtask" && rel.targetTaskId === taskId,
  );

  if (!taskId) return null;

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex flex-col gap-2.5 pb-4">
        {parentRelations.map(
          (relation) =>
            relation.sourceTask && (
              <TaskParentLink
                key={relation.id}
                parent={relation.sourceTask}
                workspaceId={workspaceId}
                canEdit={canUpdateTasks()}
                unlinkPending={unlinkPending}
                onUnlink={async () => {
                  try {
                    await deleteRelation(relation.id);
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : t("tasks:subtasks.unlinkError"),
                    );
                  }
                }}
              />
            ),
        )}
        <TaskTitle taskId={taskId} />
      </div>

      {properties}

      <TaskDescription taskId={taskId} />

      {canUpdateTasks() && (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {!hasAcceptanceCriteria && !showAcceptanceEditor && (
            <Button
              variant="ghost"
              size="xs"
              className="w-fit rounded-full ps-1.5 pe-3 font-medium text-subtle hover:text-foreground"
              data-task-action="addAcceptanceCriteria"
              onClick={() => setShowAcceptanceEditor(true)}
            >
              <ShieldCheck />
              {t("tasks:acceptanceCriteria.addTrigger")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="xs"
            className="w-fit rounded-full ps-1.5 pe-3 font-medium text-subtle hover:text-foreground"
            data-task-action="setParent"
            onClick={() => setIsLinkingParent(true)}
          >
            <Link2 />
            {t("tasks:subtasks.chooseParent")}
          </Button>
          {parentRelations.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              className="w-fit rounded-full ps-1.5 pe-3 font-medium text-subtle hover:text-foreground"
              data-task-action="promoteSubtask"
              disabled={promotePending}
              onClick={() => promoteSubtask({ taskId })}
            >
              <ArrowUpRightFromSquare />
              {t("tasks:actions.promoteToTask")}
            </Button>
          )}
        </div>
      )}
      {isLinkingParent && (
        <div className="mt-2">
          <SubtaskLinkPicker
            taskId={taskId}
            workspaceId={workspaceId}
            direction="parent"
            onClose={() => setIsLinkingParent(false)}
          />
        </div>
      )}

      <div className="mt-6 flex flex-col gap-6">
        {(hasAcceptanceCriteria || showAcceptanceEditor) && (
          <TaskAcceptanceCriteria
            taskId={taskId}
            items={acceptanceCriteria}
            autoFocusInput={showAcceptanceEditor && !hasAcceptanceCriteria}
          />
        )}
        {task && (
          <TaskSubtasks
            taskId={taskId}
            projectId={projectId}
            workspaceId={workspaceId}
            parentStatus={task.status}
            parentTaskTitle={task.title}
          />
        )}
        <TaskRelations
          taskId={taskId}
          projectId={projectId}
          workspaceId={workspaceId}
        />
        <TaskTimeTracking key={taskId} taskId={taskId} />
        <ExternalLinksAccordion
          taskId={taskId}
          externalLinks={externalLinks as ExternalLink[]}
          isLoading={isLoadingExternalLinks}
        />
        <TaskAgentRunsSection
          taskId={taskId}
          projectId={projectId}
          externalLinks={externalLinks as ExternalLink[]}
        />
        <PluginTaskPanels
          taskId={taskId}
          projectId={projectId}
          workspaceId={workspaceId}
          taskWorkspaceId={task?.workspaceId}
        />
      </div>

      <TaskActivity
        taskId={taskId}
        projectId={projectId}
        className="mt-8 border-border/75 border-t pt-6"
      />
    </div>
  );
}

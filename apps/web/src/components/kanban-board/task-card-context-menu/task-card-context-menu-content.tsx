import { AGENT_KINDS, isAgentRole } from "@kaneo/permissions";
import { useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArrowUpRightFromSquare,
  CircleDot,
  Copy,
  CornerDownRight,
  FolderKanban,
  LinkIcon,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { T3CodeIcon } from "@/components/icons/t3-code-icon";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import { AssigneeAvatar } from "@/components/task/properties/assignee-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { useDuplicateTask } from "@/hooks/mutations/task/use-duplicate-task";
import { usePromoteSubtask } from "@/hooks/mutations/task/use-promote-subtask";
import { useUpdateTask } from "@/hooks/mutations/task/use-update-task";
import { useUpdateTaskAssignee } from "@/hooks/mutations/task/use-update-task-assignee";
import { useUpdateTaskDescription } from "@/hooks/mutations/task/use-update-task-description";
import { useUpdateTaskStatus } from "@/hooks/mutations/task/use-update-task-status";
import { useUpdateTaskPriority } from "@/hooks/mutations/task/use-update-task-status-priority";
import { useUpdateTaskTitle } from "@/hooks/mutations/task/use-update-task-title";
import type { GithubIntegration } from "@/fetchers/github-integration/get-github-integration";
import type { GitlabIntegration } from "@/fetchers/gitlab-integration/get-gitlab-integration";
import type getProjects from "@/fetchers/project/get-projects";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { useT3CodeIntegration } from "@/hooks/queries/t3-code-integration/use-t3-code-integration";
import { useTaskT3CodeLinks } from "@/hooks/queries/t3-code-integration/use-task-t3-code-links";
import useGetProjectMembers from "@/hooks/queries/workspace-users/use-get-project-members";
import { useT3CodeTaskActions } from "@/hooks/use-t3-code-task-action";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import type { ProjectWithTasks } from "@/types/project";
import { getColumnIcon } from "@/lib/column";
import { generateLink } from "@/lib/generate-link";
import { getInitials } from "@/lib/get-initials";
import { getPriorityLabel } from "@/lib/i18n/domain";
import { getPriorityIcon } from "@/lib/priority";
import { resolveT3CodeRepository } from "@/lib/t3-code";
import { getTaskPath } from "@/lib/task-link";
import { toast } from "@/lib/toast";
import type Task from "@/types/task";
import { PriorityGlyph } from "@/components/task-chips/priority-glyph";
import ConvertTaskToProjectModal from "@/components/shared/modals/convert-task-to-project-modal";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import { DueDateSubmenu } from "./due-date-submenu";
import { TaskLabelsContextMenu } from "./task-labels-context-menu";

type TaskCardContext = {
  worskpaceId: string;
  workspaceSlug?: string | null;
  projectId: string;
};

type TaskCardContextMenuContentProps = {
  task: Task;
  taskCardContext: TaskCardContext;
  onDeleteClick: () => void;
};

export default function TaskCardContextMenuContent({
  task,
  taskCardContext,
  onDeleteClick,
}: TaskCardContextMenuContentProps) {
  const { t } = useTranslation();
  const [createSubtaskOpen, setCreateSubtaskOpen] = useState(false);
  const [convertToProjectOpen, setConvertToProjectOpen] = useState(false);
  const queryClient = useQueryClient();
  const { data: columnsData, isError: columnsError } = useGetColumns(
    task.projectId,
  );
  const cachedBoard = queryClient.getQueryData<ProjectWithTasks>([
    "tasks",
    task.projectId,
  ]);
  const columns = (columnsData ?? cachedBoard?.columns ?? []).map((col) => ({
    slug: col.slug,
    name: col.name,
    icon: col.icon,
    color: col.color,
    isFinal: col.isFinal,
  }));
  const { data: projectMembers } = useGetProjectMembers({
    workspaceId: taskCardContext.worskpaceId,
    projectId: task.projectId,
  });
  const { data: boundT3CodeLinks = [] } = useTaskT3CodeLinks(
    task.id,
    task.projectId,
  );
  const { data: t3CodeConnection } = useT3CodeIntegration(task.projectId);
  const { mutateAsync: updateTask } = useUpdateTask();
  const { mutateAsync: updateTaskPriority } = useUpdateTaskPriority();
  const { mutateAsync: updateTaskStatus } = useUpdateTaskStatus();
  const { mutateAsync: updateTaskAssignee } = useUpdateTaskAssignee();
  const { mutateAsync: updateTaskTitle } = useUpdateTaskTitle();
  const { mutateAsync: updateTaskDescription } = useUpdateTaskDescription();
  const { mutate: duplicateTask } = useDuplicateTask();
  const { mutate: promoteSubtask } = usePromoteSubtask();
  const {
    canCreateProjects,
    canCreateTasks,
    canUpdateTasks,
    canDeleteTasks,
    canAssignTasks,
    canUpdateLabels,
  } = useWorkspacePermission();
  const canCreateProject = canCreateProjects?.() ?? false;
  const canCreate = canCreateTasks();
  const canEdit = canUpdateTasks();
  const canDelete = canDeleteTasks();
  const canAssign = canAssignTasks();
  const isSubtask = Boolean(
    task.isSubtask || (task.subtaskParents && task.subtaskParents.length > 0),
  );

  const usersOptions = useMemo(() => {
    return projectMembers?.map((member) => ({
      label: member.name || member.email,
      value: member.id,
      image: member.image ?? "",
      name: member.name,
      isAgent: isAgentRole(member.role) || Boolean(member.agentKind),
      agentKind: member.agentKind ?? null,
    }));
  }, [projectMembers]);

  const assigneeAgentKind = useMemo(() => {
    const matched = projectMembers?.find((member) => member.id === task.userId);
    return matched?.agentKind ?? task.assigneeAgentKind ?? null;
  }, [projectMembers, task.assigneeAgentKind, task.userId]);

  const workspaceProjects = queryClient.getQueryData<
    Awaited<ReturnType<typeof getProjects>>
  >(["projects", taskCardContext.worskpaceId]);
  const cachedTask = queryClient.getQueryData<Task>(["task", task.id]);
  const cachedGithub = queryClient.getQueryData<GithubIntegration | null>([
    "github-integration",
    task.projectId,
  ]);
  const cachedGitlab = queryClient.getQueryData<GitlabIntegration | null>([
    "gitlab-integration",
    task.projectId,
  ]);
  const taskProject =
    workspaceProjects?.find((project) => project.id === task.projectId) ??
    (cachedBoard
      ? { id: cachedBoard.id, name: cachedBoard.name, slug: cachedBoard.slug }
      : null);

  const t3Code = useT3CodeTaskActions({
    task: {
      ...task,
      description: task.description ?? cachedTask?.description ?? null,
    },
    workspaceId: taskCardContext.worskpaceId,
    workspace: {
      id: taskCardContext.worskpaceId,
      slug: taskCardContext.workspaceSlug,
    },
    project: taskProject,
    workspaceProjects,
    externalLinks: task.externalLinks,
    boundSessions: boundT3CodeLinks,
    defaultEnvironmentId: t3CodeConnection?.environmentId ?? null,
    assigneeAgentKind,
    repository: resolveT3CodeRepository({
      github: cachedGithub,
      gitlab: cachedGitlab,
    }),
  });

  const handleCopyTaskLink = () => {
    const path = getTaskPath({
      workspaceId: taskCardContext.worskpaceId,
      workspace: {
        id: taskCardContext.worskpaceId,
        slug: taskCardContext.workspaceSlug,
      },
      projectId: task.projectId,
      workspaceProjects,
      taskId: task.id,
      taskNumber: task.number,
      title: task.title,
    });
    const taskLink = generateLink(path);

    navigator.clipboard.writeText(taskLink);
    toast.success(t("tasks:contextMenu.copyLinkSuccess"), { icon: LinkIcon });
  };

  const handleDuplicateTask = () => {
    duplicateTask({
      taskId: task.id,
      title: t("tasks:duplicate.titleSuffix", { title: task.title }),
    });
  };

  const handleChange = async (field: keyof Task, value: string | Date) => {
    try {
      switch (field) {
        case "priority":
          await updateTaskPriority({ ...task, priority: value as string });
          break;
        case "status":
          await updateTaskStatus({ ...task, status: value as string });
          break;
        case "userId":
          await updateTaskAssignee({ ...task, userId: value as string });
          break;
        case "title":
          await updateTaskTitle({ ...task, title: value as string });
          break;
        case "description":
          await updateTaskDescription({
            ...task,
            description: value as string,
          });
          break;
        default:
          await updateTask({
            ...task,
            [field]: value,
          });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("tasks:update.error"),
      );
    }
  };

  return (
    <>
      <ContextMenuContent className="w-52">
        <ContextMenuItem
          className="[&>svg]:mx-0"
          onClick={t3Code.launchPrimary}
        >
          {t3Code.activeAgentKind === "t3" ? (
            <T3CodeIcon className="size-3.5 text-muted-foreground" />
          ) : (
            <AgentKindIcon
              kind={t3Code.activeAgentKind}
              className={`size-3.5 ${AGENT_KIND_META[t3Code.activeAgentKind].entryIconClassName}`}
            />
          )}
          <span>
            {t3Code.activeAgentKind === "t3"
              ? t3Code.hasLinkedThread
                ? t("tasks:t3Code.openThread")
                : t("tasks:t3Code.run")
              : t3Code.hasBoundSession
                ? t("tasks:agentEntry.openSession", {
                    agent: AGENT_KIND_META[t3Code.activeAgentKind].label,
                  })
                : t("tasks:agentEntry.run", {
                    agent: AGENT_KIND_META[t3Code.activeAgentKind].label,
                  })}
          </span>
        </ContextMenuItem>
        {t3Code.hasLinkedThread && (
          <ContextMenuItem
            className="[&>svg]:mx-0"
            onClick={t3Code.launchNewThread}
          >
            <Plus className="size-3.5 text-muted-foreground" />
            <span>{t("tasks:t3Code.newThread")}</span>
          </ContextMenuItem>
        )}
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <T3CodeIcon className="size-3.5 text-muted-foreground" />
            <span>{t("tasks:agentEntry.runWithOther")}</span>
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className="w-44">
            {AGENT_KINDS.filter((kind) => kind !== t3Code.activeAgentKind).map(
              (kind) => (
                <ContextMenuItem
                  key={kind}
                  className="[&>svg]:mx-0"
                  onClick={() => t3Code.launchForAgent(kind)}
                >
                  {kind === "t3" ? (
                    <T3CodeIcon className="size-3.5 text-muted-foreground" />
                  ) : (
                    <AgentKindIcon
                      kind={kind}
                      className={`size-3.5 ${AGENT_KIND_META[kind].entryIconClassName}`}
                    />
                  )}
                  <span>
                    {kind === "t3"
                      ? t("tasks:t3Code.run")
                      : t("tasks:agentEntry.run", {
                          agent: AGENT_KIND_META[kind].label,
                        })}
                  </span>
                </ContextMenuItem>
              ),
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuItem
          className="[&>svg]:mx-0"
          onClick={() => void t3Code.copyPrompt()}
        >
          <Copy className="size-3.5 text-muted-foreground" />
          <span>{t("tasks:t3Code.copyPrompt")}</span>
        </ContextMenuItem>
        <ContextMenuItem className="[&>svg]:mx-0" onClick={handleCopyTaskLink}>
          <LinkIcon className="size-3.5 text-muted-foreground" />
          <span>{t("tasks:contextMenu.copyLink")}</span>
        </ContextMenuItem>

        {(canEdit || canAssign) && <ContextMenuSeparator />}

        {canEdit && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <PriorityGlyph priority="high" />
              <span>{t("tasks:priority.label")}</span>
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-48">
              <ContextMenuCheckboxItem
                key="no-priority"
                checked={task.priority === "no-priority"}
                onCheckedChange={() => handleChange("priority", "no-priority")}
                closeOnClick
                className="[&_svg]:text-muted-foreground"
              >
                {getPriorityIcon("no-priority")}
                <span>{getPriorityLabel("no-priority")}</span>
              </ContextMenuCheckboxItem>
              {["low", "medium", "high", "urgent"].map((priority) => (
                <ContextMenuCheckboxItem
                  key={priority}
                  checked={task.priority === priority}
                  onCheckedChange={() => handleChange("priority", priority)}
                  closeOnClick
                  className="[&_svg]:text-muted-foreground"
                >
                  {getPriorityIcon(priority)}
                  <span className="capitalize">
                    {getPriorityLabel(priority)}
                  </span>
                </ContextMenuCheckboxItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}

        {canEdit && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <CircleDot className="size-3.5 text-muted-foreground" />
              <span>{t("tasks:status.label")}</span>
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-48">
              {!columnsData && !cachedBoard?.columns && (
                <ContextMenuItem disabled>
                  {columnsError
                    ? t("common:modals.createTask.statusLoadError")
                    : t("common:empty.loading")}
                </ContextMenuItem>
              )}
              {columns.map((col) => (
                <ContextMenuCheckboxItem
                  key={col.slug}
                  checked={task.status === col.slug}
                  onCheckedChange={() => handleChange("status", col.slug)}
                  closeOnClick
                  className="[&_svg]:text-muted-foreground"
                >
                  {getColumnIcon(col.slug, col.isFinal, col.icon, col.color)}
                  <span>{col.name}</span>
                </ContextMenuCheckboxItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}

        {canEdit && <DueDateSubmenu task={task} />}

        {canUpdateLabels() && (
          <TaskLabelsContextMenu
            taskId={task.id}
            workspaceId={taskCardContext.worskpaceId}
          />
        )}

        {canAssign && usersOptions && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <UserRound className="size-3.5 text-muted-foreground" />
              <span>{t("tasks:assignee.label")}</span>
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-48">
              <ContextMenuCheckboxItem
                checked={!task.userId}
                onCheckedChange={() => handleChange("userId", "")}
                closeOnClick
              >
                <div
                  className="w-6 h-6 rounded-full bg-muted border border-border flex items-center justify-center"
                  title={t("tasks:assignee.unassigned")}
                >
                  <span className="text-[10px] font-medium text-muted-foreground">
                    ?
                  </span>{" "}
                </div>
                {t("tasks:assignee.unassigned")}
              </ContextMenuCheckboxItem>
              {usersOptions.map((user) => (
                <ContextMenuCheckboxItem
                  key={user.value}
                  checked={task.userId === user.value}
                  onCheckedChange={() =>
                    handleChange("userId", user.value ?? "")
                  }
                  closeOnClick
                >
                  {user.isAgent ? (
                    <AssigneeAvatar
                      name={user.name}
                      image={user.image}
                      assigned
                      isAgent
                      agentKind={user.agentKind}
                      className="size-6"
                    />
                  ) : (
                    <Avatar className="h-6 w-6">
                      <AvatarImage
                        src={user.image ?? ""}
                        alt={user.name || ""}
                      />
                      <AvatarFallback className="text-xs font-medium border border-border/30">
                        {getInitials(user.name)}
                      </AvatarFallback>
                    </Avatar>
                  )}

                  <span className="truncate">{user.label}</span>
                </ContextMenuCheckboxItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}

        {(canCreate || canEdit || canDelete) && (
          <>
            {(canCreate || canEdit) && (
              <>
                <ContextMenuSeparator />

                {canCreate && canEdit && (
                  <ContextMenuItem
                    className="[&>svg]:mx-0"
                    onClick={() => setCreateSubtaskOpen(true)}
                  >
                    <CornerDownRight className="size-3.5 text-muted-foreground" />
                    <span>{t("tasks:subtasks.create")}</span>
                  </ContextMenuItem>
                )}
                {canEdit && isSubtask && (
                  <ContextMenuItem
                    className="[&>svg]:mx-0"
                    onClick={() => promoteSubtask({ taskId: task.id })}
                  >
                    <ArrowUpRightFromSquare className="size-3.5 text-muted-foreground" />
                    <span>{t("tasks:actions.promoteToTask")}</span>
                  </ContextMenuItem>
                )}
                {canCreateProject && canEdit && (
                  <ContextMenuItem
                    className="[&>svg]:mx-0"
                    onClick={() => setConvertToProjectOpen(true)}
                  >
                    <FolderKanban className="size-3.5 text-muted-foreground" />
                    <span>{t("tasks:actions.convertToProject")}</span>
                  </ContextMenuItem>
                )}
                {canCreate && (
                  <ContextMenuItem
                    className="[&>svg]:mx-0"
                    onClick={handleDuplicateTask}
                  >
                    <Copy className="size-3.5 text-muted-foreground" />
                    <span>{t("tasks:actions.duplicate")}</span>
                  </ContextMenuItem>
                )}

                {canEdit && task.status !== "archived" && (
                  <ContextMenuItem
                    className="[&>svg]:mx-0"
                    onClick={() => handleChange("status", "archived")}
                  >
                    <Archive className="size-3.5 text-muted-foreground" />
                    <span>{t("tasks:actions.archive")}</span>
                  </ContextMenuItem>
                )}
              </>
            )}

            {canDelete && (
              <>
                <ContextMenuSeparator />

                <ContextMenuItem
                  className="text-destructive [&>svg]:mx-0"
                  onClick={(e) => {
                    e.preventDefault();
                    setTimeout(() => {
                      onDeleteClick();
                    }, 0);
                  }}
                >
                  <Trash2 className="size-3.5" />
                  <span>{t("tasks:actions.delete")}</span>
                </ContextMenuItem>
              </>
            )}
          </>
        )}
      </ContextMenuContent>
      {createSubtaskOpen && (
        <CreateTaskModal
          open
          projectId={task.projectId}
          parentTaskId={task.id}
          parentTaskTitle={task.title}
          onClose={() => setCreateSubtaskOpen(false)}
        />
      )}
      {convertToProjectOpen && (
        <ConvertTaskToProjectModal
          open
          task={task}
          workspaceId={taskCardContext.worskpaceId}
          onClose={() => setConvertToProjectOpen(false)}
        />
      )}
    </>
  );
}

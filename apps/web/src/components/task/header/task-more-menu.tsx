import { AGENT_KINDS } from "@kaneo/permissions";
import type { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import {
  ArrowUpRightFromSquare,
  CopyIcon,
  Ellipsis,
  ExternalLinkIcon,
  FileTextIcon,
  FolderKanbanIcon,
  GitBranchIcon,
  HashIcon,
  LinkIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { T3CodeIcon } from "@/components/icons/t3-code-icon";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import ConvertTaskToProjectModal from "@/components/shared/modals/convert-task-to-project-modal";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "@/components/ui/menu";
import { usePromoteSubtask } from "@/hooks/mutations/task/use-promote-subtask";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useGetTaskRelations from "@/hooks/queries/task-relation/use-get-task-relations";
import type { useT3CodeTaskActions } from "@/hooks/use-t3-code-task-action";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toolbarIconButtonClass } from "@/components/project/toolbar/toolbar-icon-button-class";
import type { useTaskCopyActions } from "./use-task-copy-actions";

type TaskMoreMenuProps = {
  taskId: string;
  workspaceId: string;
  actions: ReturnType<typeof useTaskCopyActions>;
  t3Code: ReturnType<typeof useT3CodeTaskActions>;
  deleteHandle: AlertDialogPrimitive.Handle<unknown>;
};

export function TaskMoreMenu({
  taskId,
  workspaceId,
  actions,
  t3Code,
  deleteHandle,
}: TaskMoreMenuProps) {
  const { t } = useTranslation();
  const [convertOpen, setConvertOpen] = useState(false);
  const { data: task } = useGetTask(taskId);
  const { data: relations = [] } = useGetTaskRelations(taskId);
  const { mutate: promoteSubtask, isPending: promotePending } =
    usePromoteSubtask();
  const { canCreateProjects, canUpdateTasks, canDeleteTasks } =
    useWorkspacePermission();

  const canEdit = canUpdateTasks?.() ?? false;
  const canConvertToProject = (canCreateProjects?.() ?? false) && canEdit;
  const isSubtask = Boolean(
    task?.isSubtask ||
    relations.some(
      (rel) => rel.relationType === "subtask" && rel.targetTaskId === taskId,
    ),
  );
  const showConvertSection =
    (canEdit && isSubtask) || (canConvertToProject && Boolean(task));

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("tasks:bulk.moreActions")}
              className={toolbarIconButtonClass}
            />
          }
        >
          <Ellipsis />
        </MenuTrigger>
        <MenuPopup align="end" className="min-w-56">
          <MenuItem
            disabled={!t3Code.primaryTarget}
            onClick={t3Code.launchPrimary}
          >
            {t3Code.activeAgentKind === "t3" ? (
              <T3CodeIcon />
            ) : (
              <AgentKindIcon
                kind={t3Code.activeAgentKind}
                className={
                  AGENT_KIND_META[t3Code.activeAgentKind].entryIconClassName
                }
              />
            )}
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
          </MenuItem>
          {t3Code.hasLinkedThread && (
            <MenuItem
              disabled={!t3Code.newThreadTarget}
              onClick={t3Code.launchNewThread}
            >
              <PlusIcon />
              {t("tasks:t3Code.newThread")}
            </MenuItem>
          )}
          {AGENT_KINDS.filter((kind) => kind !== t3Code.activeAgentKind).map(
            (kind) => (
              <MenuItem
                key={kind}
                disabled={!t3Code.primaryTarget}
                onClick={() => t3Code.launchForAgent(kind)}
              >
                {kind === "t3" ? (
                  <T3CodeIcon />
                ) : (
                  <AgentKindIcon
                    kind={kind}
                    className={AGENT_KIND_META[kind].entryIconClassName}
                  />
                )}
                {kind === "t3"
                  ? t("tasks:t3Code.run")
                  : t("tasks:agentEntry.run", {
                      agent: AGENT_KIND_META[kind].label,
                    })}
              </MenuItem>
            ),
          )}
          <MenuItem disabled={!t3Code.primaryTarget} onClick={t3Code.openInWeb}>
            <ExternalLinkIcon />
            {t("tasks:t3Code.openWeb")}
          </MenuItem>
          <MenuItem
            disabled={!t3Code.primaryTarget}
            onClick={() => void t3Code.copyPrompt()}
          >
            <CopyIcon />
            {t("tasks:t3Code.copyPrompt")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={actions.copyLink} className="sm:hidden">
            <LinkIcon />
            {t("tasks:properties.copyTaskLink")}
          </MenuItem>
          <MenuItem onClick={actions.copyBranch} className="sm:hidden">
            <GitBranchIcon />
            {t("tasks:properties.copyTaskBranch")}
          </MenuItem>
          <MenuItem onClick={actions.copyId}>
            <HashIcon />
            {t("navigation:shortcuts.items.copyTaskId")}
            <MenuShortcut>
              <ShortcutKeys id="copyTaskId" tone="muted" />
            </MenuShortcut>
          </MenuItem>
          <MenuItem onClick={actions.copyTitle}>
            <CopyIcon />
            {t("navigation:shortcuts.items.copyTaskTitle")}
            <MenuShortcut>
              <ShortcutKeys id="copyTaskTitle" tone="muted" />
            </MenuShortcut>
          </MenuItem>
          <MenuItem onClick={actions.copyMarkdown}>
            <FileTextIcon />
            {t("navigation:shortcuts.items.copyAsMarkdown")}
            <MenuShortcut>
              <ShortcutKeys id="copyAsMarkdown" tone="muted" />
            </MenuShortcut>
          </MenuItem>
          {showConvertSection && (
            <>
              <MenuSeparator />
              {canEdit && isSubtask && (
                <MenuItem
                  disabled={promotePending}
                  onClick={() => promoteSubtask({ taskId })}
                >
                  <ArrowUpRightFromSquare />
                  {t("tasks:actions.promoteToTask")}
                </MenuItem>
              )}
              {canConvertToProject && task && (
                <MenuItem onClick={() => setConvertOpen(true)}>
                  <FolderKanbanIcon />
                  {t("tasks:actions.convertToProject")}
                </MenuItem>
              )}
            </>
          )}
          {canDeleteTasks() && (
            <>
              <MenuSeparator />
              <MenuItem
                variant="destructive"
                onClick={() => deleteHandle.open(null)}
              >
                <Trash2Icon />
                {t("tasks:delete.action")}
                <MenuShortcut>
                  <ShortcutKeys id="deleteTask" tone="muted" />
                </MenuShortcut>
              </MenuItem>
            </>
          )}
        </MenuPopup>
      </Menu>
      {convertOpen && task && (
        <ConvertTaskToProjectModal
          open
          task={{
            id: task.id,
            title: task.title,
            description: task.description,
            descriptionDeferred: task.descriptionDeferred,
            subtaskCounts: task.subtaskCounts,
          }}
          workspaceId={workspaceId}
          onClose={() => setConvertOpen(false)}
        />
      )}
    </>
  );
}

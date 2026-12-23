import { isAgentEmail, isAgentRole } from "@kaneo/permissions";
import { CrownIcon, ShieldIcon, UserMinusIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DirectoryAvatar } from "@/components/admin/directory/directory-avatar";
import { RowActionsContextMenu } from "@/components/settings/row-actions-context-menu";
import {
  type RowAction,
  RowActionsMenu,
} from "@/components/settings/row-actions-menu";
import { AgentBadge } from "@/components/team/agent-badge";
import type { ProjectAccessValue } from "@/components/team/project-access/project-access-value";
import { Badge } from "@/components/ui/badge";
import type { AdminWorkspaceMember } from "@/fetchers/admin/workspace-types";
import { getWorkspaceRoleLabel } from "./get-workspace-role-label";
import { isWorkspaceOwnerRole } from "./is-workspace-owner-role";
import { MemberAccessButton } from "./member-access-button";
import WorkspaceRoleSelect from "./workspace-role-select";

type Props = {
  member: AdminWorkspaceMember;
  roleOptions: readonly string[];
  access: ProjectAccessValue | undefined;
  isOnlyOwner: boolean;
  /** Without `workspaces:manage` the row is read-only. */
  canManage: boolean;
  isUpdatingRole: boolean;
  onRoleChange: (role: string) => void;
  onEditAccess: () => void;
  onMakeOwner: () => void;
  onRemove: () => void;
};

function WorkspaceMemberRow({
  member,
  roleOptions,
  access,
  isOnlyOwner,
  canManage,
  isUpdatingRole,
  onRoleChange,
  onEditAccess,
  onMakeOwner,
  onRemove,
}: Props) {
  const { t } = useTranslation();
  const isOwner = isWorkspaceOwnerRole(member.role);
  const isAgent = isAgentRole(member.role);
  const hideSyntheticEmail = isAgentEmail(member.email);
  const name = member.name || member.email;
  const actions: RowAction[] =
    isOnlyOwner || !canManage
      ? []
      : [
          ...(!isAgent
            ? [
                {
                  id: "make-owner",
                  label: t("settings:adminWorkspaces.members.makeOwner"),
                  icon: CrownIcon,
                  onSelect: onMakeOwner,
                },
              ]
            : []),
          {
            id: "remove",
            label: t("settings:adminWorkspaces.members.remove"),
            icon: UserMinusIcon,
            destructive: true,
            onSelect: onRemove,
          },
        ];

  return (
    <RowActionsContextMenu actions={actions}>
      <div
        role="listitem"
        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <DirectoryAvatar name={name} image={member.image} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="block truncate text-sm font-medium">{name}</span>
              {isAgent ? <AgentBadge size="xs" /> : null}
            </div>
            <span className="block truncate text-xs text-muted-foreground">
              {hideSyntheticEmail
                ? t("team:members.agentSubtitle", {
                    defaultValue: "Workspace agent",
                  })
                : member.email}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
            {isOwner ? (
              <Badge variant="outline" className="gap-1 px-1.5">
                <ShieldIcon aria-hidden="true" />
                {t("team:roles.owner")}
              </Badge>
            ) : !canManage ? (
              <Badge variant="secondary" className="px-1.5">
                {getWorkspaceRoleLabel(member.role, t)}
              </Badge>
            ) : (
              <WorkspaceRoleSelect
                size="sm"
                className="w-full"
                label={t("settings:adminWorkspaces.members.roleLabel", {
                  name,
                })}
                value={member.role}
                options={roleOptions}
                disabled={isUpdatingRole}
                onValueChange={(role) => {
                  if (role !== member.role) onRoleChange(role);
                }}
              />
            )}
          </div>
          <div className="shrink-0 sm:w-28">
            <MemberAccessButton
              name={name}
              isOwner={isOwner}
              access={access}
              onEditAccess={onEditAccess}
            />
          </div>
          <div className="flex w-7 shrink-0 justify-end">
            {actions.length > 0 ? (
              <RowActionsMenu
                label={t("settings:adminWorkspaces.members.actions", { name })}
                actions={actions}
              />
            ) : null}
          </div>
        </div>
      </div>
    </RowActionsContextMenu>
  );
}

export default WorkspaceMemberRow;

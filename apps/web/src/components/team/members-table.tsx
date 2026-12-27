import {
  type AgentKind,
  DEFAULT_ROLE_NAMES,
  isAgentEmail,
  isAgentRole,
  normalizeAgentKind,
} from "@kaneo/permissions";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import {
  Bot,
  CopyIcon,
  KeyRoundIcon,
  MailIcon,
  MailXIcon,
  PencilIcon,
  ShieldCheckIcon,
  ShieldIcon,
  TrashIcon,
  UserMinusIcon,
} from "lucide-react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RowActionsContextMenu } from "@/components/settings/row-actions-context-menu";
import {
  type RowAction,
  RowActionsMenu,
} from "@/components/settings/row-actions-menu";
import useCancelInvitation from "@/hooks/mutations/workspace-user/use-cancel-invitation";
import useDeleteWorkspaceUser from "@/hooks/mutations/workspace-user/use-delete-workspace-user";
import useUpdateWorkspaceUserRole from "@/hooks/mutations/workspace-user/use-update-workspace-user-role";
import useWorkspaceRoles from "@/hooks/queries/workspace/use-workspace-roles";
import useGetMyProjectAccess from "@/hooks/queries/workspace-users/use-get-my-project-access";
import useGetWorkspaceProjectAccess from "@/hooks/queries/workspace-users/use-get-workspace-project-access";
import { useCopyInvitationLink } from "@/hooks/use-copy-invitation-link";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { formatDateMedium } from "@/lib/format";
import { getInitials } from "@/lib/get-initials";
import { toast } from "@/lib/toast";
import type {
  WorkspaceUser,
  WorkspaceUserInvitation,
} from "@/types/workspace-user";
import { useAuth } from "../providers/auth-provider/hooks/use-auth";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { MemberGroupRow } from "./member-group-row";
import AgentApiKeysDialog from "./agent-api-keys-dialog";
import MemberProjectAccessDialog from "./member-project-access-dialog";
import RenameAgentDialog from "./rename-agent-dialog";
import {
  ALL_PROJECTS_ACCESS,
  type ProjectAccessValue,
} from "./project-access/project-access-value";
import { findMemberProjectAccess } from "./project-access/find-member-project-access";
import { getInvitationProjectAccess } from "./project-access/get-invitation-project-access";

type Props = {
  workspaceId: string;
  invitations: WorkspaceUserInvitation[];
  users: WorkspaceUser[];
};

// Stable per-user pastel for the avatar fallback. Picks one of a curated set
// of Tailwind tone pairs from a cheap string hash so the same user keeps the
// same color across re-renders without server-side state.
const AVATAR_TONES = [
  "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  "bg-violet-500/15 text-violet-600 dark:text-violet-300",
  "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
] as const;

// Names that are NOT "truly custom": viewer/member/admin are seeded as
// editable workspace_role rows on every workspace creation, and owner is a
// static built-in. The Select already lists them as built-ins, so we filter
// them out of the custom-roles tail to avoid duplicate options.
const RESERVED_ROLE_NAMES = new Set<string>([...DEFAULT_ROLE_NAMES, "owner"]);

function toneFor(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function MembersTable({ workspaceId, invitations, users }: Props) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const [memberToDelete, setMemberToDelete] = useState<WorkspaceUser | null>(
    null,
  );
  const [invitationToCancel, setInvitationToCancel] =
    useState<WorkspaceUserInvitation | null>(null);
  const [accessTarget, setAccessTarget] = useState<{
    userId: string;
    name: string;
    access: ProjectAccessValue;
  } | null>(null);
  const [isAccessDialogOpen, setIsAccessDialogOpen] = useState(false);
  const [agentToRename, setAgentToRename] = useState<{
    userId: string;
    name: string;
    agentKind?: AgentKind | null;
  } | null>(null);
  const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
  const [agentForApiKeys, setAgentForApiKeys] = useState<{
    userId: string;
    name: string;
  } | null>(null);
  const [isApiKeysDialogOpen, setIsApiKeysDialogOpen] = useState(false);

  const { user: currentUser } = useAuth();
  const { mutateAsync: deleteWorkspaceUser, isPending: isDeleting } =
    useDeleteWorkspaceUser();
  const { mutateAsync: cancelInvitation, isPending: isCancelling } =
    useCancelInvitation();
  const { mutateAsync: updateMemberRole } = useUpdateWorkspaceUserRole();
  const { copy: copyInvitationLink } = useCopyInvitationLink();
  const { data: allWorkspaceRoles = [] } = useWorkspaceRoles(workspaceId);
  const { canManageTeam, canUpdateMembers, canRemoveMembers, canInviteUsers } =
    useWorkspacePermission();
  const canChangeRoles = Boolean(canManageTeam());
  const canManageProjectAccess = Boolean(canUpdateMembers());
  const canRemove = Boolean(canRemoveMembers());
  const canInvite = Boolean(canInviteUsers());
  const { data: projectAccessEntries } = useGetWorkspaceProjectAccess(
    workspaceId,
    canManageProjectAccess,
  );
  const { data: myAccess } = useGetMyProjectAccess(
    workspaceId,
    canManageProjectAccess,
  );
  const managerLimited = myAccess?.projectAccess === "selected";
  const columnCount = canManageProjectAccess ? 5 : 4;

  const describeAccess = (access: ProjectAccessValue) =>
    access.projectAccess === "all"
      ? t("team:projectAccess.allProjects")
      : t("team:projectAccess.projectCount", {
          count: access.projectIds.length,
        });

  const customRoles = allWorkspaceRoles.filter(
    (role) => !RESERVED_ROLE_NAMES.has(role.role),
  );

  // Owner first, then everyone else (stable on ties so the original
  // listMembers order is preserved within each group).
  const sortedUsers = users
    .filter(
      ({ user }) =>
        !search ||
        user.name?.toLowerCase().includes(search) ||
        (!isAgentEmail(user.email) &&
          user.email.toLowerCase().includes(search)),
    )
    .sort((a, b) => {
      if (a.role === b.role) return 0;
      if (a.role === "owner") return -1;
      if (b.role === "owner") return 1;
      return 0;
    });

  const pendingInvitations = invitations.filter(
    (inv) =>
      inv.status !== "accepted" &&
      inv.status !== "canceled" &&
      inv.email.toLowerCase().includes(search),
  );

  const handleChangeRole = async (member: WorkspaceUser, role: string) => {
    if (role === member.role) return;
    try {
      await updateMemberRole({ workspaceId, memberId: member.id, role });
      toast.success(t("team:membersTable.roleUpdateSuccess"), {
        icon: ShieldCheckIcon,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:membersTable.roleUpdateError"),
      );
    }
  };

  const handleDeleteMember = async () => {
    if (!memberToDelete) return;
    try {
      await deleteWorkspaceUser({
        workspaceId,
        userId: memberToDelete.user.email,
      });
      toast.success(t("team:membersTable.removeSuccess"), {
        icon: UserMinusIcon,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:membersTable.removeError"),
      );
    } finally {
      setMemberToDelete(null);
    }
  };

  const handleCancelInvitation = async () => {
    if (!invitationToCancel) return;
    try {
      await cancelInvitation({
        invitationId: invitationToCancel.id,
        workspaceId,
      });
      toast.success(t("team:membersTable.cancelInviteSuccess"), {
        icon: MailXIcon,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:membersTable.cancelInviteError"),
      );
    } finally {
      setInvitationToCancel(null);
    }
  };

  return (
    <>
      <div className="flex min-h-(--toolbar-height) shrink-0 items-center border-b border-border/75 px-(--data-gutter)">
        <div className="relative -ms-1.5 flex w-full max-w-[19rem] items-center">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-1.5 z-10 size-3.5 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t("settings:adminUsers.searchPlaceholder")}
            placeholder={t("settings:adminUsers.searchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-7 rounded-[6px] border-transparent bg-transparent shadow-none before:hidden focus-within:border-border/80 focus-within:bg-card/80 dark:border-transparent dark:bg-transparent sm:text-[13px] [&_[data-slot=input]]:h-7 [&_[data-slot=input]]:ps-7 [&_[data-slot=input]]:py-0"
          />
        </div>
      </div>
      <Table className="border-separate border-spacing-0 text-[13px]">
        <TableHeader className="[&_tr]:border-b [&_tr]:border-border/70">
          <TableRow className="border-b border-border/70 hover:bg-transparent">
            <TableHead className="h-8 border-b border-border/70 ps-(--data-gutter) text-xs font-medium text-muted-foreground">
              {t("team:membersTable.columns.name", {
                defaultValue: "Member",
              })}
            </TableHead>
            <TableHead className="h-8 border-b border-border/70 text-xs font-medium text-muted-foreground">
              {t("team:membersTable.columns.role", { defaultValue: "Role" })}
            </TableHead>
            {canManageProjectAccess ? (
              <TableHead className="h-8 border-b border-border/70 text-xs font-medium text-muted-foreground">
                {t("team:membersTable.columns.projects")}
              </TableHead>
            ) : null}
            <TableHead className="h-8 border-b border-border/70 text-xs font-medium text-muted-foreground">
              {t("team:membersTable.columns.joined", {
                defaultValue: "Joined",
              })}
            </TableHead>
            <TableHead className="h-8 w-px border-b border-border/70 pe-(--data-gutter)" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedUsers.length > 0 && (
            <MemberGroupRow
              label={t("team:members.pageTitle")}
              count={sortedUsers.length}
              columns={columnCount}
            />
          )}
          {sortedUsers.map((member) => {
            const isSelf = currentUser?.id === member.userId;
            const showRoleSelect =
              canChangeRoles && !isSelf && member.role !== "owner";
            const access =
              member.role === "owner"
                ? ALL_PROJECTS_ACCESS
                : findMemberProjectAccess(projectAccessEntries, member.userId);
            const showAccessEdit =
              canManageProjectAccess &&
              !isSelf &&
              member.role !== "owner" &&
              !(managerLimited && access.projectAccess === "all");
            const accessLabel = describeAccess(access);
            const memberName = member.user.name || member.user.email;
            const memberIsAgent = isAgentRole(member.role);
            const memberAgentKind = normalizeAgentKind(member.user.agentKind);
            const kindMeta =
              memberIsAgent && memberAgentKind
                ? AGENT_KIND_META[memberAgentKind]
                : null;
            const isSyntheticAgent =
              memberIsAgent && isAgentEmail(member.user.email);
            const hideSyntheticEmail = isAgentEmail(member.user.email);
            const tone = kindMeta
              ? kindMeta.avatarClassName
              : memberIsAgent
                ? "bg-violet-500/15 text-violet-600 dark:text-violet-300"
                : toneFor(member.user.email);
            const memberActions: RowAction[] = [
              ...(isSyntheticAgent && canManageProjectAccess
                ? [
                    {
                      id: "rename-agent",
                      label: t("team:membersTable.renameAgent"),
                      icon: PencilIcon,
                      onSelect: () => {
                        setAgentToRename({
                          userId: member.userId,
                          name: memberName,
                          agentKind: memberAgentKind,
                        });
                        setIsRenameDialogOpen(true);
                      },
                    },
                    {
                      id: "agent-api-keys",
                      label: t("team:membersTable.manageAgentApiKeys"),
                      icon: KeyRoundIcon,
                      onSelect: () => {
                        setAgentForApiKeys({
                          userId: member.userId,
                          name: memberName,
                        });
                        setIsApiKeysDialogOpen(true);
                      },
                    },
                  ]
                : []),
              ...(!isSelf && canRemove
                ? [
                    {
                      id: "remove",
                      label: t("team:membersTable.removeMember"),
                      icon: TrashIcon,
                      destructive: true,
                      onSelect: () => setMemberToDelete(member),
                    },
                  ]
                : []),
            ];
            return (
              <RowActionsContextMenu
                key={member.user.email}
                actions={memberActions}
              >
                <TableRow className="h-13 border-0 hover:bg-accent/45">
                  <TableCell className="border-b border-border/45 ps-(--data-gutter) py-2">
                    <div className="flex items-center gap-3">
                      <Avatar className={cn("size-7", tone)}>
                        <AvatarImage
                          src={member.user.image ?? ""}
                          alt={member.user.name ?? ""}
                        />
                        <AvatarFallback className="bg-transparent text-[11px] font-medium">
                          {kindMeta ? (
                            <AgentKindIcon
                              kind={kindMeta.id}
                              className={
                                kindMeta.id === "t3"
                                  ? "h-[11px] w-[16px]"
                                  : "size-4"
                              }
                            />
                          ) : memberIsAgent ? (
                            <Bot className="size-4" aria-hidden="true" />
                          ) : (
                            getInitials(member.user.name)
                          )}
                        </AvatarFallback>
                      </Avatar>
                      {/* Capped on phones so the email truncates and the role column
                          peeks in, hinting that the table scrolls sideways. */}
                      <div className="min-w-0 max-w-[55vw] sm:max-w-none">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-medium text-foreground">
                            {member.user.name}
                          </span>
                          {isSelf ? (
                            <span className="text-xs text-muted-foreground">
                              ({t("team:members.you", { defaultValue: "You" })})
                            </span>
                          ) : null}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {hideSyntheticEmail
                            ? kindMeta
                              ? `${t("team:members.agentSubtitle", {
                                  defaultValue: "Workspace agent",
                                })} · ${kindMeta.label}`
                              : t("team:members.agentSubtitle", {
                                  defaultValue: "Workspace agent",
                                })
                            : member.user.email}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="border-b border-border/45 py-2">
                    {member.role === "owner" ? (
                      <Badge
                        variant="secondary"
                        className="h-6 gap-1 rounded-[6px] border-transparent bg-muted/90 px-2 text-xs font-medium text-muted-foreground"
                      >
                        <ShieldIcon className="size-3" />
                        {t("team:roles.owner", { defaultValue: "Owner" })}
                      </Badge>
                    ) : showRoleSelect ? (
                      <Select
                        value={member.role}
                        onValueChange={(value) => {
                          if (typeof value === "string" && value) {
                            handleChangeRole(member, value);
                          }
                        }}
                      >
                        <SelectTrigger
                          size="sm"
                          className="h-7 w-28 rounded-[6px] text-xs"
                        >
                          <SelectValue>
                            {t(`team:roles.${member.role}`, {
                              defaultValue: capitalize(member.role),
                            })}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="viewer">
                            {t("team:roles.viewer", { defaultValue: "Viewer" })}
                          </SelectItem>
                          <SelectItem value="member">
                            {t("team:roles.member", { defaultValue: "Member" })}
                          </SelectItem>
                          <SelectItem value="agent">
                            {t("team:roles.agent", { defaultValue: "Agent" })}
                          </SelectItem>
                          <SelectItem value="admin">
                            {t("team:roles.admin", { defaultValue: "Admin" })}
                          </SelectItem>
                          {/* Owner is intentionally NOT offered here: the better-auth
                              organization plugin requires an explicit ownership
                              transfer flow (a workspace must have exactly one owner).
                              That UI lives in workspace settings (TODO). */}
                          {customRoles.map((r) => (
                            <SelectItem key={r.id} value={r.role}>
                              {capitalize(r.role)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="h-6 rounded-[6px] bg-muted/90 px-2 text-xs font-medium text-muted-foreground capitalize"
                      >
                        {t(`team:roles.${member.role}`, {
                          defaultValue: capitalize(member.role),
                        })}
                      </Badge>
                    )}
                  </TableCell>
                  {canManageProjectAccess ? (
                    <TableCell className="border-b border-border/45 py-2 text-xs text-muted-foreground">
                      {!projectAccessEntries ? (
                        "–"
                      ) : showAccessEdit ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1.5 rounded-[6px] px-2 text-xs text-muted-foreground"
                          aria-label={t("team:projectAccess.editAria", {
                            name: memberName,
                            access: accessLabel,
                          })}
                          onClick={() => {
                            setAccessTarget({
                              userId: member.userId,
                              name: memberName,
                              access,
                            });
                            setIsAccessDialogOpen(true);
                          }}
                        >
                          {accessLabel}
                          <PencilIcon className="size-3" />
                        </Button>
                      ) : (
                        accessLabel
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell className="border-b border-border/45 py-2 text-xs text-muted-foreground tabular-nums">
                    {member.createdAt
                      ? formatDateMedium(member.createdAt)
                      : "–"}
                  </TableCell>
                  <TableCell className="border-b border-border/45 pe-(--data-gutter) py-2 text-right">
                    {memberActions.length > 0 ? (
                      <RowActionsMenu
                        label={t("team:membersTable.ariaRemoveMember")}
                        actions={memberActions}
                      />
                    ) : null}
                  </TableCell>
                </TableRow>
              </RowActionsContextMenu>
            );
          })}

          {pendingInvitations.length > 0 && (
            <MemberGroupRow
              label={t("navigation:sidebar.invitations")}
              count={pendingInvitations.length}
              columns={columnCount}
            />
          )}
          {pendingInvitations.map((invitation) => {
            const invitationActions: RowAction[] = canInvite
              ? [
                  {
                    id: "copy-link",
                    label: t("team:invitations.copyLink"),
                    icon: CopyIcon,
                    onSelect: () => copyInvitationLink(invitation.id),
                  },
                  {
                    id: "cancel",
                    label: t("team:membersTable.cancelInvitation"),
                    icon: TrashIcon,
                    destructive: true,
                    onSelect: () => setInvitationToCancel(invitation),
                  },
                ]
              : [];

            return (
              <RowActionsContextMenu
                key={`invite-${invitation.id}`}
                actions={invitationActions}
              >
                <TableRow className="h-13 border-0 hover:bg-accent/45">
                  <TableCell className="border-b border-border/45 ps-(--data-gutter) py-2">
                    <div className="flex items-center gap-3">
                      <div className="flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <MailIcon className="size-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-medium text-foreground">
                            {invitation.email}
                          </span>
                          <Badge
                            variant="outline"
                            size="sm"
                            className="font-mono text-[9px] uppercase tracking-wider"
                          >
                            {t("team:invitations.pendingBadge", {
                              defaultValue: "pending",
                            })}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {invitation.expiresAt
                            ? t("team:invitations.expires", {
                                defaultValue: "Expires {{date}}",
                                date: formatDateMedium(invitation.expiresAt),
                              })
                            : "–"}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="border-b border-border/45 py-2">
                    <Badge
                      variant="secondary"
                      className="h-6 rounded-[6px] bg-muted/90 px-2 text-xs font-medium text-muted-foreground capitalize"
                    >
                      {t(`team:roles.${invitation.role}`, {
                        defaultValue: capitalize(invitation.role),
                      })}
                    </Badge>
                  </TableCell>
                  {canManageProjectAccess ? (
                    <TableCell className="border-b border-border/45 py-2 text-xs text-muted-foreground">
                      {describeAccess(getInvitationProjectAccess(invitation))}
                    </TableCell>
                  ) : null}
                  <TableCell className="border-b border-border/45 py-2 text-xs text-muted-foreground">
                    –
                  </TableCell>
                  <TableCell className="border-b border-border/45 pe-(--data-gutter) py-2 text-right">
                    {invitationActions.length > 0 ? (
                      <RowActionsMenu
                        label={t("team:membersTable.ariaInvitationActions")}
                        actions={invitationActions}
                      />
                    ) : null}
                  </TableCell>
                </TableRow>
              </RowActionsContextMenu>
            );
          })}

          {sortedUsers.length === 0 && pendingInvitations.length === 0 ? (
            <TableRow className="h-14 border-0">
              <TableCell colSpan={columnCount} className="py-16 text-center">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <p className="text-[13px] font-medium text-foreground">
                    {search
                      ? t("workspace:search.noResultsTitle")
                      : t("team:membersTable.emptyTitle")}
                  </p>
                  <p className="text-xs">
                    {search
                      ? t("workspace:search.noResultsDescription")
                      : t("team:membersTable.emptyDescription")}
                  </p>
                </div>
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>

      <MemberProjectAccessDialog
        workspaceId={workspaceId}
        open={isAccessDialogOpen}
        member={accessTarget}
        access={accessTarget?.access ?? ALL_PROJECTS_ACCESS}
        onOpenChange={setIsAccessDialogOpen}
      />

      <RenameAgentDialog
        workspaceId={workspaceId}
        agent={agentToRename}
        open={isRenameDialogOpen}
        onOpenChange={setIsRenameDialogOpen}
      />

      <AgentApiKeysDialog
        workspaceId={workspaceId}
        agent={agentForApiKeys}
        open={isApiKeysDialogOpen}
        onOpenChange={setIsApiKeysDialogOpen}
      />

      <AlertDialog
        open={!!memberToDelete}
        onOpenChange={(open) => !open && setMemberToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("team:membersTable.removeDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("team:membersTable.removeDialogDescription", {
                name:
                  memberToDelete?.user.name || memberToDelete?.user.email || "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose
              render={
                <Button variant="outline" size="sm" disabled={isDeleting} />
              }
            >
              {t("common:actions.cancel")}
            </AlertDialogClose>
            <AlertDialogClose
              render={
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isDeleting}
                  onClick={handleDeleteMember}
                />
              }
            >
              <TrashIcon className="mr-2 size-4" />
              {t("team:membersTable.removeMember")}
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!invitationToCancel}
        onOpenChange={(open) => !open && setInvitationToCancel(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("team:membersTable.cancelDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("team:membersTable.cancelDialogDescription", {
                email: invitationToCancel?.email ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose
              render={
                <Button variant="outline" size="sm" disabled={isCancelling} />
              }
            >
              {t("common:actions.cancel")}
            </AlertDialogClose>
            <AlertDialogClose
              render={
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isCancelling}
                  onClick={handleCancelInvitation}
                />
              }
            >
              <TrashIcon className="mr-2 size-4" />
              {t("team:membersTable.cancelInvitation")}
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default MembersTable;

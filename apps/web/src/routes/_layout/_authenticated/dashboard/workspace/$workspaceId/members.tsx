import { createFileRoute } from "@tanstack/react-router";
import { Bot, UserPlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import CreateAgentModal from "@/components/team/create-agent-modal";
import InviteTeamMemberModal from "@/components/team/invite-team-member-modal";
import MembersTable from "@/components/team/members-table";
import { Button } from "@/components/ui/button";
import useGetFullWorkspace from "@/hooks/queries/workspace/use-get-full-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/members",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const { workspaceId } = Route.useParams();
  const { data: workspace } = useGetFullWorkspace({ workspaceId });
  const { canInviteUsers, canCreateMembers } = useWorkspacePermission();
  const canInvite = Boolean(canInviteUsers());
  const canCreateAgent = Boolean(canCreateMembers());
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isCreateAgentOpen, setIsCreateAgentOpen] = useState(false);

  return (
    <>
      <PageTitle title={t("team:members.pageTitle")} />
      <WorkspaceLayout
        title={t("team:members.pageTitle")}
        headerActions={
          canInvite || canCreateAgent ? (
            <div className="flex items-center gap-1.5">
              {canCreateAgent ? (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setIsCreateAgentOpen(true)}
                  className="h-7 gap-1.5 rounded-[6px] text-xs sm:h-7"
                >
                  <Bot className="size-3.5" />
                  {t("team:members.createAgent")}
                </Button>
              ) : null}
              {canInvite ? (
                <Button
                  variant="default"
                  size="xs"
                  onClick={() => setIsInviteOpen(true)}
                  className="h-7 gap-1.5 rounded-[6px] text-xs sm:h-7"
                >
                  <UserPlus className="size-3.5" />
                  {t("team:members.inviteMember")}
                </Button>
              ) : null}
            </div>
          ) : null
        }
      >
        <MembersTable
          workspaceId={workspaceId}
          users={workspace?.members ?? []}
          invitations={workspace?.invitations ?? []}
        />

        <CreateAgentModal
          workspaceId={workspaceId}
          open={isCreateAgentOpen}
          onClose={() => setIsCreateAgentOpen(false)}
        />

        <InviteTeamMemberModal
          open={isInviteOpen}
          onClose={() => setIsInviteOpen(false)}
        />
      </WorkspaceLayout>
    </>
  );
}

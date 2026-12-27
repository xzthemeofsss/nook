import type { AgentKind } from "@kaneo/permissions";
import type { authClient } from "@/lib/auth-client";

type RawWorkspaceUser = NonNullable<
  Awaited<ReturnType<typeof authClient.organization.listMembers>>["data"]
>[number];

export type WorkspaceUser = Omit<RawWorkspaceUser, "user"> & {
  user: RawWorkspaceUser["user"] & {
    agentKind?: AgentKind | null;
  };
};

// Active workspace member (current user's membership)
export type ActiveWorkspaceUser = NonNullable<
  Awaited<ReturnType<typeof authClient.organization.getActiveMember>>["data"]
>;

// Workspace invitation types
export type WorkspaceUserInvitation = NonNullable<
  Awaited<ReturnType<typeof authClient.organization.listInvitations>>["data"]
>[number];

export type UserInvitation = NonNullable<
  Awaited<
    ReturnType<typeof authClient.organization.listUserInvitations>
  >["data"]
>[number];

export default WorkspaceUser;

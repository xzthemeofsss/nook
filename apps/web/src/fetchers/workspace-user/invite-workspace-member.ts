import { authClient } from "@/lib/auth-client";

export type InviteWorkspaceMemberRequest = {
  workspaceId: string;
  email: string;
  role?: string;
};

const inviteWorkspaceMember = async ({
  workspaceId,
  email,
  role = "member",
}: InviteWorkspaceMemberRequest) => {
  const { data, error } = await authClient.organization.inviteMember({
    organizationId: workspaceId,
    email,
    role: role as "owner" | "admin" | "member",
  });

  if (error) {
    throw new Error(error.message || "Failed to invite workspace member");
  }

  return data;
};

export default inviteWorkspaceMember;

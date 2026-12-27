import { client } from "@kaneo/libs";
import { type AgentKind, normalizeAgentKind } from "@kaneo/permissions";
import { requireRecordList } from "@/fetchers/require-record-list";
import { authClient } from "@/lib/auth-client";

export type GetActiveWorkspaceUsersRequest = {
  workspaceId: string;
};

async function fetchWorkspaceMemberAgentKinds(
  workspaceId: string,
): Promise<Map<string, AgentKind | null>> {
  try {
    const response = await client.workspace[":workspaceId"].members.$get({
      param: { workspaceId },
      query: {},
    });
    if (!response.ok) return new Map();
    const members = await response.json();
    if (!Array.isArray(members)) return new Map();
    const map = new Map<string, AgentKind | null>();
    for (const member of members) {
      if (member && typeof member.id === "string") {
        map.set(member.id, normalizeAgentKind(member.agentKind));
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

async function getActiveWorkspaceUsers({
  workspaceId,
}: GetActiveWorkspaceUsersRequest) {
  const [{ data, error }, agentKindsByUserId] = await Promise.all([
    authClient.organization.listMembers({
      query: {
        organizationId: workspaceId,
      },
    }),
    fetchWorkspaceMemberAgentKinds(workspaceId),
  ]);

  if (error) {
    throw new Error(error.message || "Failed to fetch workspace users");
  }

  requireRecordList(
    data.members,
    (member) => typeof member.userId === "string",
  );
  return {
    ...data,
    members: data.members.map((member) => ({
      ...member,
      user: {
        ...member.user,
        agentKind: agentKindsByUserId.get(member.userId) ?? null,
      },
    })),
  };
}

export default getActiveWorkspaceUsers;

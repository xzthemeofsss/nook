import { client } from "@kaneo/libs";
import type { AgentKind } from "@kaneo/permissions";
import { HttpError } from "@/lib/http-error";

export type UpdateWorkspaceAgentRequest = {
  workspaceId: string;
  userId: string;
  name?: string;
  agentKind?: AgentKind | null;
};

async function updateWorkspaceAgent({
  workspaceId,
  userId,
  name,
  agentKind,
}: UpdateWorkspaceAgentRequest) {
  const response = await client.workspace[":workspaceId"].agents[
    ":userId"
  ].$patch({
    param: { workspaceId, userId },
    json: {
      ...(name !== undefined ? { name } : {}),
      ...(agentKind !== undefined ? { agentKind } : {}),
    },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateWorkspaceAgent;

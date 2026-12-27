import { client } from "@kaneo/libs";
import type { AgentKind } from "@kaneo/permissions";
import { HttpError } from "@/lib/http-error";

export type CreateWorkspaceAgentRequest = {
  workspaceId: string;
  name: string;
  agentKind?: AgentKind | null;
  projectAccess?: "all" | "selected";
  projectIds?: string[];
};

async function createWorkspaceAgent({
  workspaceId,
  name,
  agentKind,
  projectAccess = "all",
  projectIds = [],
}: CreateWorkspaceAgentRequest) {
  const response = await client.workspace[":workspaceId"].agents.$post({
    param: { workspaceId },
    json: {
      name,
      ...(agentKind !== undefined ? { agentKind } : {}),
      projectAccess,
      projectIds,
    },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createWorkspaceAgent;

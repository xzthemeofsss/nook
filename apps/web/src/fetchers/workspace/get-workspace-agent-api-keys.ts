import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type WorkspaceAgentApiKey = {
  id: string;
  name: string | null;
  start: string | null;
  machineName: string | null;
  enabled: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
};

async function getWorkspaceAgentApiKeys(workspaceId: string, userId: string) {
  const response = await client.workspace[":workspaceId"].agents[":userId"][
    "api-keys"
  ].$get({
    param: { workspaceId, userId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getWorkspaceAgentApiKeys;

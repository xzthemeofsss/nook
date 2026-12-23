import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type CreateWorkspaceAgentApiKeyRequest = {
  workspaceId: string;
  userId: string;
  name: string;
  expiresIn?: number | null;
};

async function createWorkspaceAgentApiKey({
  workspaceId,
  userId,
  name,
  expiresIn,
}: CreateWorkspaceAgentApiKeyRequest) {
  const response = await client.workspace[":workspaceId"].agents[":userId"][
    "api-keys"
  ].$post({
    param: { workspaceId, userId },
    json: { name, ...(expiresIn !== undefined ? { expiresIn } : {}) },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createWorkspaceAgentApiKey;

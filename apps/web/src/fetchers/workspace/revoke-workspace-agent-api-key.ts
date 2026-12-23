import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type RevokeWorkspaceAgentApiKeyRequest = {
  workspaceId: string;
  userId: string;
  apiKeyId: string;
};

async function revokeWorkspaceAgentApiKey({
  workspaceId,
  userId,
  apiKeyId,
}: RevokeWorkspaceAgentApiKeyRequest) {
  const response = await client.workspace[":workspaceId"].agents[":userId"][
    "api-keys"
  ][":apiKeyId"].$delete({
    param: { workspaceId, userId, apiKeyId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default revokeWorkspaceAgentApiKey;

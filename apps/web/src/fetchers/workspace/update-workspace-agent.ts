import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type UpdateWorkspaceAgentRequest = {
  workspaceId: string;
  userId: string;
  name: string;
};

async function updateWorkspaceAgent({
  workspaceId,
  userId,
  name,
}: UpdateWorkspaceAgentRequest) {
  const response = await client.workspace[":workspaceId"].agents[
    ":userId"
  ].$patch({
    param: { workspaceId, userId },
    json: { name },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateWorkspaceAgent;

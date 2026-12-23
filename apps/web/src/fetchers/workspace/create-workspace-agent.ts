import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type CreateWorkspaceAgentRequest = {
  workspaceId: string;
  name: string;
  projectAccess?: "all" | "selected";
  projectIds?: string[];
};

async function createWorkspaceAgent({
  workspaceId,
  name,
  projectAccess = "all",
  projectIds = [],
}: CreateWorkspaceAgentRequest) {
  const response = await client.workspace[":workspaceId"].agents.$post({
    param: { workspaceId },
    json: { name, projectAccess, projectIds },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createWorkspaceAgent;

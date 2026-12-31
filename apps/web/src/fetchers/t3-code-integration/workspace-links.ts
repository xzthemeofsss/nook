import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WorkspaceT3CodeRunsResponse } from "./types";

export async function getWorkspaceT3CodeLinks(
  workspaceId: string,
  options?: { machine?: string; limit?: number },
): Promise<WorkspaceT3CodeRunsResponse> {
  const response = await client["t3-code-integration"].workspace[
    ":workspaceId"
  ].links.$get({
    param: { workspaceId },
    query: {
      ...(options?.machine ? { machine: options.machine } : {}),
      ...(options?.limit ? { limit: String(options.limit) } : {}),
    },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json() as Promise<WorkspaceT3CodeRunsResponse>;
}

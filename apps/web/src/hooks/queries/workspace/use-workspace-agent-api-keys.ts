import { useQuery } from "@tanstack/react-query";
import getWorkspaceAgentApiKeys from "@/fetchers/workspace/get-workspace-agent-api-keys";

function useWorkspaceAgentApiKeys(
  workspaceId: string,
  userId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["workspace-agent-api-keys", workspaceId, userId],
    enabled: Boolean(workspaceId && userId && enabled),
    queryFn: () => getWorkspaceAgentApiKeys(workspaceId, userId as string),
  });
}

export default useWorkspaceAgentApiKeys;

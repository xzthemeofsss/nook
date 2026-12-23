import { useMutation, useQueryClient } from "@tanstack/react-query";
import revokeWorkspaceAgentApiKey, {
  type RevokeWorkspaceAgentApiKeyRequest,
} from "@/fetchers/workspace/revoke-workspace-agent-api-key";

function useRevokeWorkspaceAgentApiKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: RevokeWorkspaceAgentApiKeyRequest) =>
      revokeWorkspaceAgentApiKey(request),
    onSuccess: (_data, { workspaceId, userId }) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-agent-api-keys", workspaceId, userId],
      });
    },
  });
}

export default useRevokeWorkspaceAgentApiKey;

import { useMutation, useQueryClient } from "@tanstack/react-query";
import createWorkspaceAgentApiKey, {
  type CreateWorkspaceAgentApiKeyRequest,
} from "@/fetchers/workspace/create-workspace-agent-api-key";

function useCreateWorkspaceAgentApiKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateWorkspaceAgentApiKeyRequest) =>
      createWorkspaceAgentApiKey(request),
    onSuccess: (_data, { workspaceId, userId }) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-agent-api-keys", workspaceId, userId],
      });
    },
  });
}

export default useCreateWorkspaceAgentApiKey;

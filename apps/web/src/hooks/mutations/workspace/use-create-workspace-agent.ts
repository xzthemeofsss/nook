import { useMutation, useQueryClient } from "@tanstack/react-query";
import createWorkspaceAgent, {
  type CreateWorkspaceAgentRequest,
} from "@/fetchers/workspace/create-workspace-agent";

function useCreateWorkspaceAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateWorkspaceAgentRequest) =>
      createWorkspaceAgent(request),
    onSuccess: (_data, { workspaceId }) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace", "full", workspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-users", workspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", workspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["project-members", workspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-project-access", workspaceId],
      });
    },
  });
}

export default useCreateWorkspaceAgent;

import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateWorkspaceAgent, {
  type UpdateWorkspaceAgentRequest,
} from "@/fetchers/workspace/update-workspace-agent";

function useUpdateWorkspaceAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: UpdateWorkspaceAgentRequest) =>
      updateWorkspaceAgent(request),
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
    },
  });
}

export default useUpdateWorkspaceAgent;

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteT3CodeConnection,
  getT3CodeConnection,
  saveT3CodeConnection,
} from "@/fetchers/t3-code-integration/connection";
import type { T3CodeConnectionInput } from "@/fetchers/t3-code-integration/types";

export function useT3CodeIntegration(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = ["t3-code-integration", projectId];

  const query = useQuery({
    queryKey,
    queryFn: () => getT3CodeConnection(projectId),
    enabled: Boolean(projectId),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey });
  };

  const save = useMutation({
    mutationFn: (input: Partial<T3CodeConnectionInput>) =>
      saveT3CodeConnection(projectId, input, Boolean(query.data)),
    onSuccess: refresh,
  });

  const disconnect = useMutation({
    mutationFn: () => deleteT3CodeConnection(projectId),
    onSuccess: async () => {
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({ queryKey: ["t3-code-task-links"] }),
      ]);
    },
  });

  return {
    ...query,
    save: save.mutateAsync,
    disconnect: disconnect.mutateAsync,
    isPending: save.isPending || disconnect.isPending,
  };
}

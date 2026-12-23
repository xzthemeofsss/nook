import { useMutation, useQueryClient } from "@tanstack/react-query";
import convertTaskToProject from "@/fetchers/task/convert-task-to-project";
import { prefetchBoard } from "@/hooks/queries/task/prefetch-board";
import { invalidateMyWork } from "@/lib/invalidate-my-work";
import { invalidateProjectFieldValues } from "@/lib/invalidate-project-field-values";

export function useConvertTaskToProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: convertTaskToProject,
    onSuccess: async (result, variables) => {
      invalidateMyWork(queryClient);
      invalidateProjectFieldValues(queryClient, result.sourceProjectId);
      invalidateProjectFieldValues(queryClient, result.project.id);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        queryClient.invalidateQueries({
          queryKey: ["tasks", result.sourceProjectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["tasks", result.project.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["task", variables.taskId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["task-relations"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["activities", variables.taskId],
        }),
        ...result.migratedTaskIds.flatMap((migratedTaskId) => [
          queryClient.invalidateQueries({
            queryKey: ["task", migratedTaskId],
          }),
          queryClient.invalidateQueries({
            queryKey: ["activities", migratedTaskId],
          }),
          queryClient.invalidateQueries({
            queryKey: ["external-links", migratedTaskId],
          }),
        ]),
        prefetchBoard(queryClient, result.project.id),
      ]);
    },
  });
}

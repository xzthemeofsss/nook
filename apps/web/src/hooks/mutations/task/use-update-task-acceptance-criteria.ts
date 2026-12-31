import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateTaskAcceptanceCriteria from "@/fetchers/task/update-task-acceptance-criteria";
import type Task from "@/types/task";
import type { TaskAcceptanceCriterion } from "@/types/task";

export function useUpdateTaskAcceptanceCriteria() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      taskId,
      acceptanceCriteria,
    }: {
      taskId: string;
      acceptanceCriteria: TaskAcceptanceCriterion[];
    }) => updateTaskAcceptanceCriteria(taskId, acceptanceCriteria),
    onMutate: async ({ taskId, acceptanceCriteria }) => {
      await queryClient.cancelQueries({ queryKey: ["task", taskId] });
      const previous = queryClient.getQueryData<Task>(["task", taskId]);
      if (previous) {
        queryClient.setQueryData<Task>(["task", taskId], {
          ...previous,
          acceptanceCriteria:
            acceptanceCriteria.length > 0 ? acceptanceCriteria : null,
        });
      }
      return { previous, taskId };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["task", context.taskId], context.previous);
      }
    },
    onSettled: (_data, _error, { taskId }) => {
      void queryClient.invalidateQueries({ queryKey: ["task", taskId] });
    },
  });
}

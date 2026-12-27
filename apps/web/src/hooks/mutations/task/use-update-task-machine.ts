import { client } from "@kaneo/libs";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@/lib/http-error";
import { patchBoardTask } from "@/lib/patch-board-task";
import type { ProjectWithTasks } from "@/types/project";

export function useUpdateTaskMachine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      taskId,
      executionMachine,
    }: {
      taskId: string;
      projectId: string;
      executionMachine: string | null;
    }) => {
      const response = await client.task[":id"].$patch({
        param: { id: taskId },
        json: { executionMachine },
      });
      if (!response.ok) {
        throw await HttpError.fromResponse(response);
      }
      return response.json();
    },
    onSuccess: (updated, { taskId, projectId }) => {
      const nextMachine = updated.executionMachine ?? null;
      queryClient.setQueryData<ProjectWithTasks>(
        ["tasks", projectId],
        (board) =>
          board
            ? (patchBoardTask(board, taskId, {
                projectId,
                executionMachine: nextMachine,
              }) ?? board)
            : board,
      );
      queryClient.invalidateQueries({ queryKey: ["task", taskId] });
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
    },
  });
}

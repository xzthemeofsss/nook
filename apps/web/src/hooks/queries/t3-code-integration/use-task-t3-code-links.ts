import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createTaskT3CodeLink,
  deleteTaskT3CodeLink,
  getTaskT3CodeLinks,
  updateTaskT3CodeLink,
} from "@/fetchers/t3-code-integration/task-links";
import type {
  CreateT3CodeTaskLinkInput,
  UpdateT3CodeTaskLinkInput,
} from "@/fetchers/t3-code-integration/types";

export function useTaskT3CodeLinks(taskId: string, projectId?: string) {
  const queryClient = useQueryClient();
  const queryKey = ["t3-code-task-links", taskId];

  const query = useQuery({
    queryKey,
    queryFn: () => getTaskT3CodeLinks(taskId),
    enabled: Boolean(taskId),
  });

  const invalidateAfterMutation = async (activitySynced: boolean) => {
    const tasks: Promise<unknown>[] = [
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ["t3-code-workspace-links"] }),
      queryClient.invalidateQueries({ queryKey: ["task", taskId] }),
    ];
    if (projectId) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: ["tasks", projectId] }),
      );
    }
    if (activitySynced) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: ["activities", taskId] }),
      );
    }
    await Promise.all(tasks);
  };

  const createLink = useMutation({
    mutationFn: (input: CreateT3CodeTaskLinkInput) =>
      createTaskT3CodeLink(taskId, input),
    onSuccess: (result) =>
      invalidateAfterMutation(
        Boolean(result.taskStatusSyncedTo || result.taskAssigneeSyncedTo),
      ),
  });

  const updateLink = useMutation({
    mutationFn: ({
      linkId,
      data,
    }: {
      linkId: string;
      data: UpdateT3CodeTaskLinkInput;
    }) => updateTaskT3CodeLink(taskId, linkId, data),
    onSuccess: (result) =>
      invalidateAfterMutation(
        Boolean(result.taskStatusSyncedTo || result.taskAssigneeSyncedTo),
      ),
  });

  const deleteLink = useMutation({
    mutationFn: (linkId: string) => deleteTaskT3CodeLink(taskId, linkId),
    onSuccess: () => invalidateAfterMutation(false),
  });

  return {
    ...query,
    createLink,
    updateLink,
    deleteLink,
  };
}

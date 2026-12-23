import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRightFromSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import promoteSubtask from "@/fetchers/task/promote-subtask";
import { invalidateRelationTaskProject } from "@/hooks/mutations/task-relation/invalidate-relation-task-project";
import { toast } from "@/lib/toast";

export function usePromoteSubtask() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: promoteSubtask,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: ["task", result.task.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ["tasks", result.task.projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["activities", result.task.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ["task-relations", result.task.id],
        refetchType: "all",
      });
      for (const parentTaskId of result.parentTaskIds) {
        void invalidateRelationTaskProject(queryClient, parentTaskId);
        void queryClient.invalidateQueries({
          queryKey: ["task", parentTaskId],
        });
        void queryClient.invalidateQueries({
          queryKey: ["task-relations", parentTaskId],
          refetchType: "all",
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ["task-relations", "project"],
      });
      toast.success(t("tasks:promote.success"), {
        icon: ArrowUpRightFromSquare,
      });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : t("tasks:promote.error"),
      );
    },
  });
}

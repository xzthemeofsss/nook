import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import getTask from "@/fetchers/task/get-task";
import { toast } from "@/lib/toast";
import { usePluginScope } from "./plugin-scope-context";

export function usePluginOpenTask(): (taskId: string) => void {
  const { workspaceId } = usePluginScope();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useCallback(
    (taskId: string) => {
      queryClient
        .fetchQuery({
          queryKey: ["task", taskId],
          queryFn: () => getTask(taskId),
        })
        .then((task) =>
          navigate({
            to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
            params: { workspaceId, projectId: task.projectId, taskId },
          }),
        )
        .catch(() => {
          toast.error(t("common:plugins.openTaskFailed"));
        });
    },
    [navigate, queryClient, t, workspaceId],
  );
}

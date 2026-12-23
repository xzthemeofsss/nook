import { useMutation, useQueryClient } from "@tanstack/react-query";
import uploadProjectIcon from "@/fetchers/project/upload-project-icon";
import { prepareAvatarImage } from "@/lib/prepare-avatar-image";

type UploadProjectIconVariables = {
  projectId: string;
  file: File;
};

function useUploadProjectIcon(workspaceId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, file }: UploadProjectIconVariables) => {
      const { contentType, data } = await prepareAvatarImage(file);
      return uploadProjectIcon({ projectId, contentType, data });
    },
    onSuccess: async (_data, { projectId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tasks", projectId] }),
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        ...(workspaceId
          ? [
              queryClient.invalidateQueries({
                queryKey: ["projects", workspaceId],
              }),
              queryClient.invalidateQueries({
                queryKey: ["projects", workspaceId, projectId],
              }),
            ]
          : []),
      ]);
    },
  });
}

export default useUploadProjectIcon;

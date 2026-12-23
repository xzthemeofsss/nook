import {
  type MutateOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";
import type getProjects from "@/fetchers/project/get-projects";
import reorderProjects from "@/fetchers/project/reorder-projects";

type ProjectList = NonNullable<Awaited<ReturnType<typeof getProjects>>>;

type ReorderProjectsVariables = {
  workspaceId: string;
  projects: ProjectList;
  previousProjects?: ProjectList;
  previousWithArchived?: ProjectList;
};

function useReorderProjects() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ workspaceId, projects }: ReorderProjectsVariables) =>
      reorderProjects(
        workspaceId,
        projects.map((project, index) => ({ id: project.id, position: index })),
      ),
    onError: (
      _error,
      { workspaceId, previousProjects, previousWithArchived },
    ) => {
      if (previousProjects) {
        queryClient.setQueryData(["projects", workspaceId], previousProjects);
      }
      if (previousWithArchived) {
        queryClient.setQueryData(
          ["projects", workspaceId, "including-archived"],
          previousWithArchived,
        );
      }
    },
    onSettled: (_data, _error, { workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: ["projects", workspaceId] });
    },
  });

  // Writes the cache here rather than in `onMutate`, which sits behind an await
  // and lands a render later than dnd-kit's own state clear.
  const reorder = useCallback(
    (
      workspaceId: string,
      orderedProjects: ProjectList,
      options?: MutateOptions<unknown, Error, ReorderProjectsVariables>,
    ) => {
      const queryKey = ["projects", workspaceId];
      const archivedQueryKey = ["projects", workspaceId, "including-archived"];
      const previousProjects = queryClient.getQueryData<ProjectList>(queryKey);
      const previousWithArchived =
        queryClient.getQueryData<ProjectList>(archivedQueryKey);
      const reindexed = orderedProjects.map((project, index) => ({
        ...project,
        position: index,
      }));

      queryClient.setQueryData<ProjectList>(
        queryKey,
        // Positions rewritten, not just the array order, or a second drag
        // before the refetch sorts new indices against stale ones.
        reindexed,
      );

      if (previousWithArchived) {
        const reorderedIds = new Set(reindexed.map((project) => project.id));
        const remaining = previousWithArchived.filter(
          (project) => !reorderedIds.has(project.id),
        );
        queryClient.setQueryData<ProjectList>(archivedQueryKey, [
          ...reindexed,
          ...remaining,
        ]);
      }

      // After the write, never before: awaiting an in-flight abort first would
      // paint the old order in the gap.
      queryClient.cancelQueries({ queryKey });

      mutation.mutate(
        {
          workspaceId,
          projects: orderedProjects,
          previousProjects,
          previousWithArchived,
        },
        options,
      );
    },
    [queryClient, mutation],
  );

  return reorder;
}

export default useReorderProjects;

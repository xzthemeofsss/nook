import { createFileRoute, redirect } from "@tanstack/react-router";
import {
  type BoardLayout,
  parseBoardLayout,
} from "@/components/project/views/project-views";

type BacklogSearchParams = {
  taskId?: string;
  returnTo?: BoardLayout;
};

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/project/$projectId/backlog",
)({
  validateSearch: (search: Record<string, unknown>): BacklogSearchParams => ({
    taskId: typeof search.taskId === "string" ? search.taskId : undefined,
    returnTo: parseBoardLayout(search.returnTo),
  }),
  beforeLoad: ({ params, search }) => {
    if (search.taskId) {
      throw redirect({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
        params: {
          workspaceId: params.workspaceId,
          projectId: params.projectId,
          taskId: search.taskId,
        },
        replace: true,
      });
    }

    throw redirect({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
      params: {
        workspaceId: params.workspaceId,
        projectId: params.projectId,
      },
      search: search.returnTo ? { layout: search.returnTo } : {},
      replace: true,
    });
  },
});

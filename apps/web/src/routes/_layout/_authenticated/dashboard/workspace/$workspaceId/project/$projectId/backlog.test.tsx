import { describe, expect, it, vi } from "vite-plus/test";
import type { BoardLayout } from "@/components/project/views/project-views";
import { Route } from "./backlog";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  redirect: (options: unknown) => ({ redirect: options }),
}));

type RedirectRoute = {
  validateSearch: (search: Record<string, unknown>) => {
    taskId?: string;
    returnTo?: BoardLayout;
  };
  beforeLoad: (context: {
    params: { workspaceId: string; projectId: string };
    search: { taskId?: string; returnTo?: BoardLayout };
  }) => void;
};

const route = Route as unknown as RedirectRoute;
const params = { workspaceId: "w1", projectId: "p1" };

function redirectFor(search: { taskId?: string; returnTo?: BoardLayout }) {
  try {
    route.beforeLoad({ params, search });
  } catch (thrown) {
    return thrown;
  }
  return null;
}

describe("legacy Backlog route", () => {
  it("redirects bookmarks to the unified project board", () => {
    expect(redirectFor({})).toEqual({
      redirect: {
        to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
        params,
        search: {},
        replace: true,
      },
    });
  });

  it("preserves a board layout hint when no task is specified", () => {
    expect(
      route.validateSearch({ taskId: "t1", returnTo: "list", extra: 1 }),
    ).toEqual({
      taskId: "t1",
      returnTo: "list",
    });
    expect(redirectFor({ returnTo: "list" })).toMatchObject({
      redirect: {
        to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
        search: { layout: "list" },
      },
    });
  });

  it("sends legacy backlog task links directly to the task page", () => {
    expect(redirectFor({ taskId: "t1", returnTo: "list" })).toEqual({
      redirect: {
        to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
        params: { ...params, taskId: "t1" },
        replace: true,
      },
    });
  });
});

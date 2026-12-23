import { expect, it } from "vite-plus/test";
import { resolveProjectView, routeForView } from "./project-views";
import { viewLocation } from "./view-location";

it("serves board and list from the board route", () => {
  expect(routeForView("list")).toBe("board");
  expect(routeForView("calendar")).toBe("calendar");
  expect(resolveProjectView("board", "list")).toBe("list");
  expect(resolveProjectView("calendar", "list")).toBe("calendar");
});

it("serves a plugin layout from its own route", () => {
  expect(routeForView("plugin:gantt:timeline")).toBe("plugin:gantt:timeline");
  expect(resolveProjectView("plugin:gantt:timeline", "list")).toBe(
    "plugin:gantt:timeline",
  );
  expect(viewLocation("plugin:gantt:timeline", "w", "p")).toEqual({
    to: "/dashboard/workspace/$workspaceId/project/$projectId/plugin/$pluginId/$viewId",
    params: {
      workspaceId: "w",
      projectId: "p",
      pluginId: "gantt",
      viewId: "timeline",
    },
  });
  expect(viewLocation("board", "w", "p", { layout: "list" })).toEqual({
    to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
    params: { workspaceId: "w", projectId: "p" },
    search: { layout: "list" },
  });
});

import type { LucideIcon } from "lucide-react";
import { CalendarDays, Rows3, SquareKanban } from "lucide-react";
import type { PluginLayoutId } from "@/lib/plugins/plugin-layout-id";

export type ProjectView = "board" | "list" | "calendar" | PluginLayoutId;

export type ProjectRoute = "board" | "calendar" | PluginLayoutId;
export type BoardLayout = "board" | "list";

export const PROJECT_ROUTE_PATHS = {
  board: "/dashboard/workspace/$workspaceId/project/$projectId/board",
  calendar: "/dashboard/workspace/$workspaceId/project/$projectId/calendar",
} as const;

export const PLUGIN_VIEW_PATH =
  "/dashboard/workspace/$workspaceId/project/$projectId/plugin/$pluginId/$viewId";

export const PROJECT_VIEWS: ReadonlyArray<{
  id: ProjectView;
  labelKey: string;
  icon: LucideIcon;
}> = [
  {
    id: "board",
    labelKey: "tasks:view.board",
    icon: SquareKanban,
  },
  {
    id: "list",
    labelKey: "tasks:view.list",
    icon: Rows3,
  },
  {
    id: "calendar",
    labelKey: "tasks:calendar.title",
    icon: CalendarDays,
  },
];

export function routeForView(view: ProjectView): ProjectRoute {
  return view === "list" ? "board" : view;
}

export function resolveProjectView(
  route: ProjectRoute,
  viewMode: "board" | "list",
): ProjectView {
  return route === "board" ? viewMode : route;
}

export function parseBoardLayout(value: unknown): BoardLayout | undefined {
  return value === "board" || value === "list" ? value : undefined;
}

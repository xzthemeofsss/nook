import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCallback } from "react";
import { useUserPreferencesStore } from "@/store/user-preferences";
import {
  type ProjectRoute,
  type ProjectView,
  PROJECT_ROUTE_PATHS,
  routeForView,
} from "./project-views";
import { viewLocation } from "./view-location";

export function useGoToProjectView({
  workspaceId,
  projectId,
  currentRoute,
}: {
  workspaceId: string;
  projectId: string;
  currentRoute: ProjectRoute;
}) {
  const navigate = useNavigate();
  const linkedLayout = useSearch({
    strict: false,
    select: (search) => search.layout,
  });
  const setViewMode = useUserPreferencesStore((state) => state.setViewMode);
  const setTaskLayout = useUserPreferencesStore((state) => state.setTaskLayout);

  return useCallback(
    (view: ProjectView) => {
      if (view === "board" || view === "list") setViewMode(view);
      setTaskLayout(view);
      const route = routeForView(view);
      if (route === currentRoute) {
        if (route === "board" && linkedLayout && linkedLayout !== view) {
          navigate({
            to: PROJECT_ROUTE_PATHS.board,
            params: { workspaceId, projectId },
            search: (search: Record<string, unknown>) => ({
              ...search,
              layout: undefined,
            }),
            replace: true,
          });
        }
        return;
      }
      navigate(viewLocation(route, workspaceId, projectId));
    },
    [
      currentRoute,
      linkedLayout,
      navigate,
      projectId,
      setTaskLayout,
      setViewMode,
      workspaceId,
    ],
  );
}

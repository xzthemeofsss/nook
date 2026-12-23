import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { toastManager } from "@/components/ui/toast";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { useUserPreferencesStore } from "@/store/user-preferences";

export function GlobalShortcuts() {
  const navigate = useNavigate();
  const router = useRouter();
  const location = useLocation();
  const { data: workspace } = useActiveWorkspace();
  const { data: projects = [] } = useGetProjects(
    { workspaceId: workspace?.id ?? "" },
    true,
  );
  const base = workspace ? `/dashboard/workspace/${workspace.id}` : null;
  const enabled = Boolean(base);
  const projectIdFromRoute = location.pathname.match(/\/project\/([^/]+)/)?.[1];
  const go = (path: string) => {
    if (base) navigate({ to: `${base}${path}` });
  };

  useShortcut("goToHome", () => go(""), { enabled });
  useShortcut("goToInbox", () => go("/inbox"), { enabled });
  useShortcut("goToMyTasks", () => go("/my-tasks"), { enabled });
  useShortcut("goToProjects", () => go("/projects"), { enabled });
  useShortcut("goToMembers", () => go("/members"), { enabled });
  useShortcut(
    "goToBoard",
    () => {
      if (projectIdFromRoute) {
        go(`/project/${projectIdFromRoute}/board`);
      } else if (projects[0]) {
        go(`/project/${projects[0].id}/board`);
      } else {
        go("/projects");
      }
    },
    { enabled },
  );
  useShortcut("goToSettings", () =>
    navigate({ to: "/dashboard/settings/account/information" }),
  );
  useShortcut("goToShortcutsSettings", () =>
    navigate({ to: "/dashboard/settings/account/shortcuts" }),
  );
  useShortcut("historyBack", () => router.history.back());
  useShortcut("historyForward", () => router.history.forward());
  useShortcut("toggleTheme", () => {
    const { theme, setTheme } = useUserPreferencesStore.getState();
    const isDark =
      theme === "dark" ||
      (theme === "system" &&
        document.documentElement.classList.contains("dark"));
    setTheme(isDark ? "light" : "dark");
  });
  useShortcut(
    "goToProject",
    (event) => {
      const project = projects[Number(event.code.replace("Digit", "")) - 1];
      if (project) go(`/project/${project.id}/board`);
    },
    { enabled: enabled && projects.length > 0 },
  );
  useShortcut("dismissToasts", () => toastManager.close());

  return null;
}

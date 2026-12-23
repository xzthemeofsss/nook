import type { ProjectWithTasks } from "@/types/project";

export type ShellTabIcon =
  | "home"
  | "inbox"
  | "my-tasks"
  | "projects"
  | "members"
  | "search"
  | "invitations"
  | "project"
  | "task"
  | "plugin";

export type ShellTabMeta = {
  label: string;
  icon: ShellTabIcon;
  projectIcon?: string | null;
};

type ResolveShellTabInput = {
  pathname: string;
  projects: ReadonlyArray<ProjectWithTasks> | undefined;
  labels: {
    home: string;
    inbox: string;
    myTasks: string;
    projects: string;
    members: string;
    search: string;
    invitations: string;
    task: string;
  };
};

export function resolveShellTabMeta({
  pathname,
  projects,
  labels,
}: ResolveShellTabInput): ShellTabMeta {
  const normalized = pathname.replace(/\/+$/, "");

  if (normalized === "/dashboard/invitations") {
    return { label: labels.invitations, icon: "invitations" };
  }

  const taskMatch = normalized.match(
    /^\/dashboard\/workspace\/[^/]+\/project\/([^/]+)\/task\/([^/]+)$/,
  );
  if (taskMatch) {
    const project = projects?.find((item) => item.id === taskMatch[1]);
    return {
      label: project ? `${project.name}` : labels.task,
      icon: "task",
      projectIcon: project?.icon ?? null,
    };
  }

  const projectMatch = normalized.match(
    /^\/dashboard\/workspace\/[^/]+\/project\/([^/]+)/,
  );
  if (projectMatch) {
    const project = projects?.find((item) => item.id === projectMatch[1]);
    return {
      label: project?.name ?? labels.projects,
      icon: "project",
      projectIcon: project?.icon ?? null,
    };
  }

  if (/^\/dashboard\/workspace\/[^/]+\/projects$/.test(normalized)) {
    return { label: labels.projects, icon: "projects" };
  }
  if (/^\/dashboard\/workspace\/[^/]+\/inbox$/.test(normalized)) {
    return { label: labels.inbox, icon: "inbox" };
  }
  if (/^\/dashboard\/workspace\/[^/]+\/my-tasks$/.test(normalized)) {
    return { label: labels.myTasks, icon: "my-tasks" };
  }
  if (/^\/dashboard\/workspace\/[^/]+\/members$/.test(normalized)) {
    return { label: labels.members, icon: "members" };
  }
  if (/^\/dashboard\/workspace\/[^/]+\/search$/.test(normalized)) {
    return { label: labels.search, icon: "search" };
  }
  if (/^\/dashboard\/workspace\/[^/]+\/plugin\//.test(normalized)) {
    return { label: labels.home, icon: "plugin" };
  }

  return { label: labels.home, icon: "home" };
}

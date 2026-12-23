import type { SettingsNav, SettingsNavGroup } from "./types";

export function filterSettingsNav(
  nav: SettingsNav,
  query: string,
): SettingsNav {
  const term = query.trim().toLowerCase();
  if (!term) return nav;

  const matches = (text: string) => text.toLowerCase().includes(term);
  const filterGroup = (group: SettingsNavGroup) =>
    matches(group.label)
      ? group
      : { ...group, links: group.links.filter((link) => matches(link.label)) };

  return {
    account: filterGroup(nav.account),
    workspace: filterGroup(nav.workspace),
    projects: nav.projects.flatMap((project) => {
      if (matches(project.name)) return [project];
      const links = project.links.filter((link) => matches(link.label));
      return links.length ? [{ ...project, links }] : [];
    }),
    admin: nav.admin && filterGroup(nav.admin),
  };
}

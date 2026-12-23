import { expect, it } from "vite-plus/test";
import { buildSettingsNav } from "./build-settings-nav";
import { filterSettingsNav } from "./filter-settings-nav";

const nav = buildSettingsNav({
  t: (key) => key,
  workspaceName: "Orbit",
  billingEnabled: false,
  canImport: false,
  adminPermissions: [],
  projects: [
    { id: "p1", name: "Studio" },
    { id: "p2", name: "Lab" },
  ],
});

it("keeps matching sections and restores the unfiltered navigation", () => {
  expect(filterSettingsNav(nav, " oRBit ").workspace).toEqual(nav.workspace);
  expect(filterSettingsNav(nav, "Studio").projects).toEqual([nav.projects[0]]);
  expect(filterSettingsNav(nav, " ")).toBe(nav);
});

it("shows only accessible settings and matching project links", () => {
  const result = filterSettingsNav(nav, "projectIntegrations");
  expect(result.admin).toBeNull();
  expect(result.account.links).toHaveLength(0);
  expect(result.projects).toHaveLength(2);
  expect(result.projects[0].links.map((link) => link.label)).toEqual([
    "settings:projectIntegrations.title",
  ]);
});

import { createFileRoute, Outlet } from "@tanstack/react-router";
import CommandPalette from "@/components/command-palette";
import { PluginsProvider } from "@/components/plugins/plugins-provider";
import SearchCommandMenu from "@/components/search-command-menu";
import { useSearchMenuStore } from "@/components/search-command-menu/search-menu-store";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";

// layout for the main app
export const Route = createFileRoute("/_layout")({
  component: RouteComponent,
});

function RouteComponent() {
  const searchOpen = useSearchMenuStore((state) => state.open);
  const setSearchOpen = useSearchMenuStore((state) => state.setOpen);
  const { data: workspace } = useActiveWorkspace();
  const searchEnabled = { enabled: Boolean(workspace?.id) };

  useShortcut("openSearch", () => setSearchOpen(true), searchEnabled);
  useShortcut("openTask", () => setSearchOpen(true), searchEnabled);
  useShortcut("openProject", () => setSearchOpen(true), searchEnabled);

  return (
    <PluginsProvider workspaceId={workspace?.id}>
      <Outlet />
      <CommandPalette />
      <SearchCommandMenu open={searchOpen} setOpen={setSearchOpen} />
    </PluginsProvider>
  );
}

import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { useShortcutsPanelStore } from "@/components/shortcuts/shortcuts-panel-store";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowUpIcon, CornerDownLeftIcon } from "lucide-react";
import {
  Fragment,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useCreateTaskStore } from "./create-task-store";
import { ProjectIcon } from "@/components/project-icon/project-icon";
import { useSearchMenuStore } from "@/components/search-command-menu/search-menu-store";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import CreateWorkspaceModal from "@/components/shared/modals/create-workspace-modal";
import {
  Command,
  CommandCollection,
  CommandDialog,
  CommandDialogPopup,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import type { ShortcutId } from "@/lib/shortcuts/catalog";
import { authClient } from "@/lib/auth-client";
import { hasInstanceAdminRole } from "@/lib/instance-admin";
import { usePlugins } from "@/lib/plugins/runtime/plugins-context";
import { selectContributions } from "@/lib/plugins/runtime/select-contributions";
import { usePluginLabel } from "@/lib/plugins/runtime/use-plugin-label";
import { toast } from "@/lib/toast";
import { useUserPreferencesStore } from "@/store/user-preferences";
import CreateProjectModal from "../shared/modals/create-project-modal";

type PaletteActionItem = {
  value: string;
  label: string;
  icon?: ReactNode;
  shortcutId?: ShortcutId;
  onRun: () => void;
};

type PaletteGroup = {
  value: string;
  label: string;
  items: PaletteActionItem[];
};

function CommandPalette() {
  const { t } = useTranslation();
  const { setTheme } = useUserPreferencesStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: workspace } = useActiveWorkspace();
  const { data: projects = [] } = useGetProjects({
    workspaceId: workspace?.id ?? "",
  });
  const { data: session } = authClient.useSession();
  const { data: config } = useGetConfig();
  const isAdmin = hasInstanceAdminRole(session?.user?.role);
  const canCreateWorkspace =
    isAdmin || (config !== undefined && !config.disableWorkspaceCreation);
  const [open, setOpen] = useState(false);
  const { open: isCreateTaskOpen, setOpen: setIsCreateTaskOpen } =
    useCreateTaskStore();
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
  const projectIdFromRoute =
    location.pathname.match(/\/project\/([^/]+)/)?.[1] ?? undefined;
  const { plugins, workspaceId: pluginWorkspaceId } = usePlugins();
  const pluginLabel = usePluginLabel();
  const { data: routeProject } = useGetProject({
    id: projectIdFromRoute ?? "",
    workspaceId: pluginWorkspaceId ?? "",
  });
  const pluginProjectId =
    routeProject && routeProject.workspaceId === pluginWorkspaceId
      ? routeProject.id
      : null;

  const openShortcutsPanel = useShortcutsPanelStore((state) => state.setOpen);
  const openSearchMenu = useSearchMenuStore((state) => state.setOpen);
  const hasWorkspace = { enabled: Boolean(workspace?.id) };

  useShortcut("openCommandMenu", () => setOpen((prev) => !prev));
  useShortcut("createTask", () => setIsCreateTaskOpen(true), hasWorkspace);
  useShortcut(
    "createProject",
    () => setIsCreateProjectOpen(true),
    hasWorkspace,
  );

  const runCommand = useCallback((command: () => void) => {
    command();
    setOpen(false);
  }, []);

  const pluginGroups = useMemo<PaletteGroup[]>(() => {
    if (!pluginWorkspaceId) return [];
    const commands = selectContributions(plugins, "commands");
    if (commands.length === 0) return [];

    return [
      {
        value: "plugins",
        label: t("navigation:commandPalette.plugins"),
        items: commands.map(({ scope, item }) => ({
          value: `plugin:${scope.id}:${item.id}`,
          label: pluginLabel(scope.id, item.title),
          onRun: () => {
            void Promise.resolve()
              .then(() =>
                item.run({
                  workspaceId: pluginWorkspaceId,
                  projectId: pluginProjectId,
                  navigate: (to: string) => void navigate({ to }),
                }),
              )
              .catch((error: unknown) => {
                console.error(`Plugin command "${scope.id}:${item.id}"`, error);
                toast.error(t("common:plugins.commandFailed"));
              });
          },
        })),
      },
    ];
  }, [plugins, pluginWorkspaceId, pluginLabel, pluginProjectId, navigate, t]);

  const projectGroups = useMemo<PaletteGroup[]>(() => {
    if (!workspace?.id || !projects?.length) return [];
    return [
      {
        value: "workspace-projects",
        label: t("navigation:sidebar.projects"),
        items: projects.map((project) => ({
          value: `project:${project.id}:${project.name}`,
          label: project.name,
          icon: (
            <ProjectIcon
              icon={project.icon}
              className="size-4 shrink-0 text-muted-foreground"
            />
          ),
          onRun: () => {
            navigate({
              to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
              params: {
                workspaceId: workspace.id,
                projectId: project.id,
              },
            });
          },
        })),
      },
    ];
  }, [navigate, projects, t, workspace?.id]);

  const groupedItems = useMemo<PaletteGroup[]>(
    () => [
      ...projectGroups,
      {
        value: "suggestions",
        label: t("navigation:commandPalette.suggestions"),
        items: [
          {
            value: "projects",
            label: t("navigation:commandPalette.projects"),
            shortcutId: "goToProjects",
            onRun: () => {
              if (!workspace?.id) return;
              navigate({
                to: "/dashboard/workspace/$workspaceId/projects",
                params: { workspaceId: workspace.id },
              });
            },
          },
          {
            value: "search",
            label: t("navigation:commandPalette.search"),
            shortcutId: "openSearch",
            onRun: () => openSearchMenu(true),
          },
          {
            value: "members",
            label: t("navigation:commandPalette.members", {
              defaultValue: "Members",
            }),
            onRun: () => {
              if (!workspace?.id) return;
              navigate({
                to: "/dashboard/workspace/$workspaceId/members",
                params: { workspaceId: workspace.id },
              });
            },
          },
          {
            value: "create-task",
            label: t("navigation:commandPalette.createTask"),
            shortcutId: "createTask",
            onRun: () => setIsCreateTaskOpen(true),
          },
          {
            value: "create-project",
            label: t("navigation:commandPalette.createProject"),
            shortcutId: "createProject",
            onRun: () => setIsCreateProjectOpen(true),
          },
        ],
      },
      {
        value: "commands",
        label: t("navigation:commandPalette.commands"),
        items: [
          ...(canCreateWorkspace
            ? [
                {
                  value: "create-workspace",
                  label: t("navigation:commandPalette.createWorkspace"),
                  onRun: () => setIsCreateWorkspaceOpen(true),
                },
              ]
            : []),
          {
            value: "theme-light",
            label: t("navigation:commandPalette.lightTheme"),
            onRun: () => setTheme("light"),
          },
          {
            value: "theme-dark",
            label: t("navigation:commandPalette.darkTheme"),
            onRun: () => setTheme("dark"),
          },
          {
            value: "theme-system",
            label: t("navigation:commandPalette.systemTheme"),
            onRun: () => setTheme("system"),
          },
          {
            value: "keyboard-shortcuts",
            label: t("navigation:commandPalette.keyboardShortcuts"),
            shortcutId: "openShortcuts",
            onRun: () => openShortcutsPanel(true),
          },
        ],
      },
      ...pluginGroups,
    ],
    [
      navigate,
      setTheme,
      setIsCreateTaskOpen,
      t,
      workspace?.id,
      canCreateWorkspace,
      openSearchMenu,
      openShortcutsPanel,
      pluginGroups,
      projectGroups,
    ],
  );

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandDialogPopup instant finalFocus={false}>
          <Command items={groupedItems}>
            <CommandInput
              placeholder={t("navigation:commandPalette.inputPlaceholder")}
            />
            <CommandPanel>
              <CommandEmpty>
                {t("navigation:commandPalette.empty")}
              </CommandEmpty>
              <CommandList>
                {(group: PaletteGroup, groupIndex: number) => (
                  <Fragment key={group.value}>
                    <CommandGroup items={group.items}>
                      <CommandGroupLabel>{group.label}</CommandGroupLabel>
                      <CommandCollection>
                        {(item: PaletteActionItem) => {
                          return (
                            <CommandItem
                              key={item.value}
                              value={item.value}
                              onClick={() => runCommand(item.onRun)}
                              className="gap-2 px-2.5"
                            >
                              {item.icon}
                              <span className="flex-1 truncate">
                                {item.label}
                              </span>
                              {item.shortcutId && (
                                <CommandShortcut>
                                  <ShortcutKeys
                                    id={item.shortcutId}
                                    tone="muted"
                                  />
                                </CommandShortcut>
                              )}
                            </CommandItem>
                          );
                        }}
                      </CommandCollection>
                    </CommandGroup>
                    {groupIndex < groupedItems.length - 1 && (
                      <CommandSeparator />
                    )}
                  </Fragment>
                )}
              </CommandList>
            </CommandPanel>
            <CommandFooter>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <KbdGroup>
                    <Kbd tone="muted">
                      <ArrowUpIcon />
                    </Kbd>
                    <Kbd tone="muted">
                      <ArrowDownIcon />
                    </Kbd>
                  </KbdGroup>
                  <span>{t("navigation:commandPalette.footer.navigate")}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Kbd tone="muted">
                    <CornerDownLeftIcon />
                  </Kbd>
                  <span>{t("navigation:commandPalette.footer.open")}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Kbd tone="muted">Esc</Kbd>
                <span>{t("navigation:commandPalette.footer.close")}</span>
              </div>
            </CommandFooter>
          </Command>
        </CommandDialogPopup>
      </CommandDialog>

      <CreateTaskModal
        open={isCreateTaskOpen}
        projectId={projectIdFromRoute}
        onClose={() => setIsCreateTaskOpen(false)}
        instant
      />
      <CreateWorkspaceModal
        open={isCreateWorkspaceOpen}
        onClose={() => setIsCreateWorkspaceOpen(false)}
      />
      <CreateProjectModal
        open={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
      />
    </>
  );
}

export default CommandPalette;

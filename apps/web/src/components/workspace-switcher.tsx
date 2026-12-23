import { useNavigate } from "@tanstack/react-router";
import {
  ChevronDown,
  LogOut,
  LogOutIcon,
  Monitor,
  Moon,
  Settings,
  SquarePen,
  Sun,
  UserPlus,
} from "lucide-react";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { useCreateTaskStore } from "@/components/command-palette/create-task-store";
import { useAuth } from "@/components/providers/auth-provider/hooks/use-auth";
import Search from "@/components/search";
import { ShortcutTooltipLabel } from "@/components/shortcuts/shortcut-tooltip-label";
import InviteTeamMemberModal from "@/components/team/invite-team-member-modal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useSignOut from "@/hooks/mutations/use-sign-out";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import useGetWorkspaces from "@/hooks/queries/workspace/use-get-workspaces";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/get-initials";
import { hasInstanceAdminRole } from "@/lib/instance-admin";
import { isComposing } from "@/lib/is-composing";
import { getModifierKeyText } from "@/lib/shortcuts/platform";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { toast } from "@/lib/toast";
import { useUserPreferencesStore } from "@/store/user-preferences";
import type { Workspace } from "@/types/workspace";
import CreateWorkspaceModal from "./shared/modals/create-workspace-modal";

export function WorkspaceSwitcher() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: workspace } = useActiveWorkspace();
  const { canCreateTasks, canInviteUsers } = useWorkspacePermission();
  const setCreateOpen = useCreateTaskStore((state) => state.setOpen);
  const createLabel = t("navigation:commandPalette.createTask");

  const { data: workspaces } = useGetWorkspaces();
  const { data: session } = authClient.useSession();
  const { data: config } = useGetConfig();
  const { mutateAsync: signOut, isPending: isSigningOut } = useSignOut(
    config?.customOAuthLogoutUrl,
  );
  const { theme, setTheme } = useUserPreferencesStore();
  const isAdmin = hasInstanceAdminRole(session?.user?.role);
  const canCreateWorkspace =
    isAdmin || (config !== undefined && !config.disableWorkspaceCreation);
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = React.useState(false);
  const [isCreateWorkspaceModalOpen, setIsCreateWorkspaceModalOpen] =
    React.useState(false);
  const [isInviteOpen, setIsInviteOpen] = React.useState(false);
  const [isSwitching, setIsSwitching] = React.useState(false);

  const handleSignOut = React.useCallback(async () => {
    try {
      await signOut();
      toast.success(t("navigation:userMenu.signedOutSuccess"), {
        icon: LogOutIcon,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("navigation:userMenu.signOutFailed"),
      );
    }
  }, [signOut, t]);

  useShortcut("logOut", () => void handleSignOut(), { enabled: Boolean(user) });

  const handleWorkspaceChange = React.useCallback(
    async (selectedWorkspace: Workspace) => {
      if (isSwitching) return;

      setIsSwitching(true);
      try {
        await authClient.organization.setActive({
          organizationId: selectedWorkspace.id,
        });

        setTimeout(() => {
          navigate({
            to: "/dashboard/workspace/$workspaceId",
            params: { workspaceId: selectedWorkspace.id },
          });
        }, 50);
      } catch (error) {
        console.error("Failed to switch workspace:", error);
      } finally {
        setTimeout(() => setIsSwitching(false), 100);
      }
    },
    [navigate, isSwitching],
  );

  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        isComposing(event) ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }
      if (!workspaces || workspaces.length === 0) return;

      if (
        (event.metaKey || event.ctrlKey) &&
        event.key >= "1" &&
        event.key <= "9"
      ) {
        event.preventDefault();
        const index = Number.parseInt(event.key, 10) - 1;
        if (index < workspaces.length) {
          handleWorkspaceChange(workspaces[index]);
          setIsOpen(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, workspaces, handleWorkspaceChange]);

  useShortcut("switchWorkspace", () => setIsOpen(true));

  if (!workspace) {
    return null;
  }

  const userInitials = user
    ? getInitials(user.name || user.email, "UN")
    : undefined;

  return (
    <>
      <div className="flex w-full items-center justify-between gap-1">
        <SidebarMenu className="min-w-0 flex-1">
          <SidebarMenuItem>
            <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    className="group h-7 w-full rounded-[8px] px-1.5 text-sidebar-foreground data-[active=true]:bg-sidebar-accent/50"
                    size="default"
                  />
                }
              >
                <Avatar className="size-4.5 shrink-0 rounded-[5px]">
                  <AvatarImage src={workspace.logo ?? undefined} alt="" />
                  <AvatarFallback className="rounded-[5px] bg-foreground/10 text-[10px] font-semibold">
                    {getInitials(workspace.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 items-center">
                  <span
                    className={`truncate text-[13px] font-medium text-foreground ${isSwitching ? "opacity-50" : ""}`}
                  >
                    {workspace.name}
                  </span>
                </div>
                {isSwitching ? (
                  <Spinner className="ml-0.5 size-3.5 text-foreground/70" />
                ) : (
                  <ChevronDown
                    className="ml-0.5 size-3 text-sidebar-foreground/75 opacity-90 transition-[rotate,opacity] duration-200 ease-out group-hover:opacity-100 data-[state=open]:rotate-180 data-[state=open]:opacity-100"
                    data-state={isOpen ? "open" : "closed"}
                  />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-60 text-sidebar-foreground"
                align="start"
                side="bottom"
                sideOffset={4}
              >
                {user ? (
                  <>
                    <div className="flex items-center gap-2 px-2 py-1.5">
                      <Avatar className="size-6 shrink-0 rounded-full">
                        <AvatarImage
                          src={user.image ?? ""}
                          alt={user.name || ""}
                        />
                        <AvatarFallback className="rounded-full border border-border/40 text-[10px] font-medium">
                          {userInitials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate text-[12.5px] font-medium text-foreground">
                          {user.name || t("navigation:userMenu.unnamedUser")}
                        </div>
                        {user.email ? (
                          <div className="truncate text-[11px] text-muted-foreground">
                            {user.email}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                  </>
                ) : null}

                <DropdownMenuItem
                  onClick={() => {
                    setIsOpen(false);
                    navigate({ to: "/dashboard/settings/account/information" });
                  }}
                  className="h-7 gap-2 text-[13px] data-highlighted:bg-sidebar-accent data-highlighted:text-sidebar-accent-foreground"
                >
                  <Settings aria-hidden="true" className="size-3.5" />
                  <span>{t("navigation:userMenu.settings")}</span>
                </DropdownMenuItem>

                {canInviteUsers() ? (
                  <DropdownMenuItem
                    onClick={() => {
                      setIsOpen(false);
                      setIsInviteOpen(true);
                    }}
                    className="h-7 gap-2 text-[13px] data-highlighted:bg-sidebar-accent data-highlighted:text-sidebar-accent-foreground"
                  >
                    <UserPlus aria-hidden="true" className="size-3.5" />
                    <span>{t("navigation:sidebar.invitePeople")}</span>
                  </DropdownMenuItem>
                ) : null}

                <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                  <span className="text-[12px] text-muted-foreground">
                    {t("settings:preferencesPage.theme")}
                  </span>
                  <div className="inline-flex items-center rounded-md border border-border/80 bg-muted/40 p-0.5">
                    {(
                      [
                        {
                          value: "light",
                          icon: Sun,
                          label: t("settings:preferencesPage.themeLight"),
                        },
                        {
                          value: "dark",
                          icon: Moon,
                          label: t("settings:preferencesPage.themeDark"),
                        },
                        {
                          value: "system",
                          icon: Monitor,
                          label: t("settings:preferencesPage.themeSystem"),
                        },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-label={option.label}
                        title={option.label}
                        onClick={() => setTheme(option.value)}
                        className={cn(
                          "flex size-5.5 cursor-pointer items-center justify-center rounded-[4px] transition-colors",
                          theme === option.value
                            ? "bg-canvas text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <option.icon aria-hidden="true" className="size-3" />
                      </button>
                    ))}
                  </div>
                </div>

                <DropdownMenuSeparator />

                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    {t("navigation:workspaceSwitcher.workspaces")}
                  </DropdownMenuLabel>
                </DropdownMenuGroup>

                {workspaces?.map((ws: Workspace, index: number) => (
                  <DropdownMenuItem
                    key={ws.id}
                    onClick={() => {
                      if (!isSwitching && ws.id !== workspace.id) {
                        handleWorkspaceChange(ws);
                        setIsOpen(false);
                      }
                    }}
                    disabled={isSwitching || ws.id === workspace.id}
                    className="h-7 text-[13px] data-highlighted:bg-sidebar-accent data-highlighted:text-sidebar-accent-foreground"
                  >
                    <span className="flex-1 truncate text-left">
                      {isSwitching && ws.id === workspace?.id
                        ? t("navigation:workspaceSwitcher.switching")
                        : ws.name}
                    </span>
                    <DropdownMenuShortcut className="gap-0.5">
                      <Kbd tone="muted">{getModifierKeyText()}</Kbd>
                      <Kbd tone="muted">{index > 8 ? "0" : index + 1}</Kbd>
                    </DropdownMenuShortcut>
                  </DropdownMenuItem>
                ))}

                {canCreateWorkspace && (
                  <DropdownMenuItem
                    onClick={() => {
                      setIsCreateWorkspaceModalOpen(true);
                      setIsOpen(false);
                    }}
                    className="h-7 text-[13px] data-highlighted:bg-sidebar-accent data-highlighted:text-sidebar-accent-foreground"
                  >
                    <span>
                      {t("navigation:workspaceSwitcher.addWorkspace")}
                    </span>
                  </DropdownMenuItem>
                )}

                {user ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="h-7 gap-2 text-[13px] data-highlighted:bg-sidebar-accent data-highlighted:text-sidebar-accent-foreground"
                    >
                      <LogOut aria-hidden="true" className="size-3.5" />
                      <span>
                        {isSigningOut
                          ? t("navigation:userMenu.signingOut")
                          : t("navigation:userMenu.logOut")}
                      </span>
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>

        <div className="flex shrink-0 items-center gap-1">
          <Search />
          {canCreateTasks() && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="size-7 rounded-[7px] border-border/80 bg-card text-foreground shadow-[0_1px_1px_rgba(0,0,0,0.04)] hover:bg-accent before:rounded-[7px] dark:border-canvas-border dark:bg-card sm:size-7"
                    aria-label={createLabel}
                    onClick={() => setCreateOpen(true)}
                  >
                    <SquarePen className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <ShortcutTooltipLabel
                    label={createLabel}
                    shortcutId="createTask"
                  />
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>

      <CreateWorkspaceModal
        open={isCreateWorkspaceModalOpen}
        onClose={() => setIsCreateWorkspaceModalOpen(false)}
      />

      <InviteTeamMemberModal
        open={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
      />
    </>
  );
}

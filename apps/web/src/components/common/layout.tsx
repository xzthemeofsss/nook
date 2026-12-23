import type React from "react";
import { type ReactNode, useEffect, useState } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { DemoAlert } from "@/components/demo-alert";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { isDemoMode } from "@/constants/urls";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useUserPreferencesEffects } from "@/hooks/use-user-preferences-effects";
import { cn } from "@/lib/cn";
import { useBackgroundStore } from "@/store/background";
import { useUserPreferencesStore } from "@/store/user-preferences";
import { hasShellEntered, markShellEntered } from "./shell-entered";
import { ShellTopBar } from "./shell-tabs/shell-top-bar";
import { useShellReveal } from "./use-shell-reveal";

type LayoutProps = {
  children: ReactNode;
  className?: string;
};

type HeaderProps = {
  children: ReactNode;
  className?: string;
};

type ContentProps = {
  children: ReactNode;
  className?: string;
};

function LayoutHeader({ children, className }: HeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        "flex h-(--header-height) shrink-0 items-center gap-2 border-b border-border/80 bg-canvas ps-(--data-gutter) pe-4 text-[13px] text-subtle",
        className,
      )}
    >
      {children}
    </header>
  );
}

function LayoutContent({ children, className }: ContentProps) {
  return (
    <div className={cn("min-h-0 flex-1 overflow-y-auto", className)}>
      <div className="h-full">{children}</div>
    </div>
  );
}

function Layout({ children, className }: LayoutProps) {
  const { sidebarDefaultOpen } = useUserPreferencesStore();
  const { background } = useBackgroundStore();
  const [isEntering] = useState(() => !hasShellEntered());
  const { data: workspace } = useActiveWorkspace();
  const isRevealed = useShellReveal(isEntering, !!workspace);

  useUserPreferencesEffects();

  useEffect(markShellEntered, []);

  return (
    <div
      className={cn(
        "flex h-svh w-full overflow-hidden bg-sidebar",
        isEntering && (isRevealed ? "shell-reveal" : "shell-pending"),
      )}
    >
      <SidebarProvider
        defaultOpen={sidebarDefaultOpen}
        className="h-svh min-h-0 overflow-hidden"
        style={
          {
            "--sidebar-width": "var(--shell-sidebar-width)",
          } as React.CSSProperties
        }
      >
        <AppSidebar />
        <div
          data-has-shell-topbar="true"
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          <ShellTopBar />
          <SidebarInset
            className={cn(
              "w-auto overflow-hidden md:mt-0",
              {
                "before:content-[''] before:absolute before:inset-0 before:bg-cover before:bg-center before:bg-(image:--bg) before:pointer-events-none":
                  background,
              },
              className,
            )}
            style={{
              // @ts-expect-error variables are not typed by React
              "--bg": `url(${background})`,
            }}
          >
            {isDemoMode && <DemoAlert />}
            {children}
          </SidebarInset>
        </div>
      </SidebarProvider>
    </div>
  );
}

Layout.Header = LayoutHeader;
Layout.Content = LayoutContent;

export default Layout;

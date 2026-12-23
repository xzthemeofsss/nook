import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Layout from "@/components/common/layout";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

type PageHeaderProps = {
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  actionsClassName?: string;
  showSidebarTrigger?: boolean;
};

export function PageHeader({
  children,
  actions,
  className,
  actionsClassName,
  showSidebarTrigger = true,
}: PageHeaderProps) {
  const { t } = useTranslation();

  return (
    <Layout.Header className={className}>
      <div className="flex w-full min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {showSidebarTrigger ? (
            <div className="flex shrink-0 items-center gap-1.5 md:group-data-[sidebar-state=expanded]/sidebar-wrapper:hidden in-data-[has-shell-topbar=true]:md:hidden">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <SidebarTrigger className="size-7 sm:size-6.5 rounded-md shrink-0 cursor-pointer text-muted-foreground hover:text-foreground [&_svg]:size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="flex items-center gap-2 text-[10px]">
                      {t("navigation:settingsLayout.toggleSidebar")}
                      <ShortcutKeys id="toggleSidebar" />
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <div
                aria-hidden="true"
                className="h-3.5 w-px shrink-0 bg-border/80"
              />
            </div>
          ) : null}
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {children}
          </div>
        </div>
        {actions ? (
          <div
            className={cn(
              "flex shrink-0 items-center gap-1.5",
              actionsClassName,
            )}
          >
            {actions}
          </div>
        ) : null}
      </div>
    </Layout.Header>
  );
}

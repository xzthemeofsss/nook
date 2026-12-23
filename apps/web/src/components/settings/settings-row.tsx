import type { ComponentProps, ReactNode } from "react";
import { SettingsIconTile } from "@/components/settings/settings-icon-tile";
import { cn } from "@/lib/cn";

type SettingsRowProps = Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  iconClassName?: string;
  badge?: ReactNode;
  children?: ReactNode;
  titleClassName?: string;
  stack?: boolean;
};

export function SettingsRow({
  title,
  description,
  icon,
  iconClassName,
  badge,
  children,
  className,
  titleClassName,
  stack = false,
  ...props
}: SettingsRowProps) {
  return (
    <div
      {...props}
      className={cn(
        "flex min-h-15 gap-3 px-4 py-3",
        stack ? "flex-col sm:flex-row sm:items-center" : "items-center",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {icon ? (
          <SettingsIconTile className={iconClassName}>{icon}</SettingsIconTile>
        ) : null}
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div
              className={cn(
                "min-w-0 text-[13px] text-subtle font-medium leading-[18px] [overflow-wrap:anywhere] [&_label]:text-[13px] [&_label]:text-subtle [&_label]:leading-[18px]",
                titleClassName,
              )}
            >
              {title}
            </div>
            {badge}
          </div>
          {description ? (
            <div className="text-xs leading-4.5 text-muted-foreground [overflow-wrap:anywhere]">
              {description}
            </div>
          ) : null}
        </div>
      </div>
      {children ? (
        <div className="flex min-w-0 max-w-full shrink-0 items-center gap-2">
          {children}
        </div>
      ) : null}
    </div>
  );
}

import type { ReactNode } from "react";

type SettingsSectionHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
};

export function SettingsSectionHeader({
  title,
  description,
  action,
}: SettingsSectionHeaderProps) {
  return (
    <div className="flex flex-col items-start gap-2 px-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0 space-y-1">
        <h2 className="text-[15px] leading-5 font-medium tracking-normal text-subtle">
          {title}
        </h2>
        {description ? (
          <p className="text-[13px] leading-[22px] text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

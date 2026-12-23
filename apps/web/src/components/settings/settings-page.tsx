import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type SettingsPageProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function SettingsPage({
  title,
  description,
  actions,
  children,
  className,
}: SettingsPageProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[720px] px-[22px] pt-4 pb-8 sm:px-10 sm:py-16 [--settings-input-width:200px] lg:[--settings-input-width:277px]",
        className,
      )}
    >
      <header className="mb-6 flex flex-col gap-3 px-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0 space-y-1">
          <h1 className="-indent-[0.09rem] text-2xl leading-8 font-medium tracking-[-0.01em]">
            {title}
          </h1>
          {description ? (
            <p className="text-[13px] leading-[22px] text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </header>
      <div className="space-y-6 sm:space-y-12">{children}</div>
    </div>
  );
}

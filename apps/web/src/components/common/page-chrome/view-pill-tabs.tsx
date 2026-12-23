import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ViewPillTabOption<T extends string> = {
  value: T;
  label: string;
  icon?: ReactNode;
  count?: number;
};

type ViewPillTabsProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<ViewPillTabOption<T>>;
  ariaLabel: string;
  className?: string;
};

export function ViewPillTabs<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: ViewPillTabsProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "-m-1 inline-flex min-w-0 items-center gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-label={
              option.count != null
                ? `${option.label} ${option.count}`
                : undefined
            }
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-7 shrink-0 cursor-pointer any-pointer-coarse:h-11 any-pointer-coarse:min-w-11 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium outline-none transition-[background-color,border-color,color,scale] duration-150 ease-out active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5 [&_svg]:shrink-0",
              active
                ? "border-transparent bg-selected text-foreground"
                : "border-border/75 bg-card/75 text-muted-foreground hover:border-border hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {option.icon ? (
              <span aria-hidden="true" className="flex items-center">
                {option.icon}
              </span>
            ) : null}
            <span>{option.label}</span>
            {option.count != null ? (
              <span
                className={cn(
                  "text-[11px] tabular-nums",
                  active ? "text-foreground/70" : "text-muted-foreground/80",
                )}
              >
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

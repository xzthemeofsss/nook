import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type PageToolbarProps = {
  children?: ReactNode;
  right?: ReactNode;
  className?: string;
};

export function PageToolbar({ children, right, className }: PageToolbarProps) {
  return (
    <div
      data-slot="page-toolbar"
      className={cn(
        "flex min-h-(--toolbar-height) shrink-0 items-center justify-between gap-2 border-b border-border/75 ps-(--row-inset) pe-4 py-1.5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
      {right ? (
        <div className="flex shrink-0 items-center gap-1.5">{right}</div>
      ) : null}
    </div>
  );
}

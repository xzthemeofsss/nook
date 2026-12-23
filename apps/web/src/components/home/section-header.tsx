import type { ReactNode } from "react";

type SectionHeaderProps = {
  title: string;
  detail?: ReactNode;
  action?: ReactNode;
};

export function SectionHeader({ title, detail, action }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between min-h-9 gap-3 rounded-lg bg-muted px-(--row-inset)">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="font-medium text-[13px] text-foreground">{title}</h2>
        {detail && (
          <span className="truncate text-[13px] text-muted-foreground">
            {detail}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}

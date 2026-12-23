import { useTranslation } from "react-i18next";
import type { T3ThreadStatus } from "@/fetchers/t3-code-integration/types";
import { cn } from "@/lib/cn";

const STATUS_STYLE: Record<T3ThreadStatus, string> = {
  idle: "bg-muted text-muted-foreground",
  preparing: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  queued: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  starting: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  running: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  waiting: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  completed: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  settled: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  interrupted: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  failed: "bg-destructive/15 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
  rolled_back: "bg-muted text-muted-foreground",
};

export function T3StatusBadge({
  status,
  className,
}: {
  status: T3ThreadStatus;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
        STATUS_STYLE[status],
        className,
      )}
    >
      {t(`settings:t3CodeIntegration.statuses.${status}`)}
    </span>
  );
}

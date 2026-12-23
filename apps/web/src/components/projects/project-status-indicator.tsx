import { Archive, CircleCheck, CircleDashed } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type { ProjectLifecycleStatus } from "./project-list-model";

const PROGRESS_RADIUS = 2.25;
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS;

// A filled wedge rather than a ring: a partial ring reads as a spinner.
function ProjectProgressWedge({
  percentage,
  className,
}: {
  percentage: number;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      className={cn("size-3.5 shrink-0", className)}
    >
      <circle
        cx="7"
        cy="7"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="7"
        cy="7"
        r={PROGRESS_RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth={PROGRESS_RADIUS * 2}
        strokeDasharray={`${(clamped / 100) * PROGRESS_CIRCUMFERENCE} ${PROGRESS_CIRCUMFERENCE}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

type ProjectStatusIndicatorProps = {
  status: ProjectLifecycleStatus;
  completionPercentage: number;
  showLabel?: boolean;
  className?: string;
};

export function ProjectStatusIndicator({
  status,
  completionPercentage,
  showLabel = false,
  className,
}: ProjectStatusIndicatorProps) {
  const { t } = useTranslation();

  const label =
    status === "archived"
      ? t("workspace:projects.projectStatus.archived")
      : status === "complete"
        ? t("workspace:projects.projectStatus.complete")
        : status === "notStarted"
          ? t("workspace:projects.projectStatus.notStarted")
          : t("workspace:projects.projectStatus.inProgress");

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-muted-foreground",
        className,
      )}
      title={`${label} (${completionPercentage}%)`}
    >
      {status === "archived" ? (
        <Archive
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground/75"
        />
      ) : status === "complete" ? (
        <CircleCheck
          aria-hidden="true"
          className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
        />
      ) : status === "notStarted" ? (
        <CircleDashed
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground/70"
        />
      ) : (
        <ProjectProgressWedge
          percentage={completionPercentage}
          className="size-3.5 shrink-0 text-amber-500 dark:text-amber-400"
        />
      )}
      <span className="font-medium text-foreground/85 tabular-nums">
        {completionPercentage}%
      </span>
      {showLabel ? (
        <span className="hidden text-muted-foreground sm:inline">{label}</span>
      ) : null}
    </div>
  );
}

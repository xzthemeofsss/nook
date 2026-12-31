import type { T3ThreadStatus } from "@/fetchers/t3-code-integration/types";
import { cn } from "@/lib/cn";

type AssigneeStatusRingProps = {
  status: T3ThreadStatus;
  badgeRingClassName?: string;
};

export function AssigneeStatusRing({
  status,
  badgeRingClassName,
}: AssigneeStatusRingProps) {
  const isSpinning = status === "running" || status === "starting";
  const isQueued = status === "preparing" || status === "queued";
  const isWaiting = status === "waiting";
  const isFailed = status === "failed" || status === "interrupted";
  const isCompleted = status === "completed";
  const isSettled = status === "settled";

  // SVG coordinates: 28x28 viewBox, radius 12, circumference ~= 75.4.
  const strokeColor = isSpinning
    ? "text-sky-400"
    : isQueued
      ? "text-sky-400/80"
      : isWaiting
        ? "text-amber-400"
        : status === "failed"
          ? "text-rose-500"
          : status === "interrupted"
            ? "text-orange-400"
            : isCompleted
              ? "text-emerald-400"
              : isSettled
                ? "text-emerald-500/65"
                : "text-muted-foreground/40";

  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 28 28"
        fill="none"
        data-t3-status-ring={status}
        className={cn(
          "pointer-events-none absolute -inset-[3.5px] size-[calc(100%+7px)] overflow-visible",
          strokeColor,
          isSpinning &&
            "animate-spin [animation-duration:1.15s] drop-shadow-[0_0_4px_rgba(56,189,248,0.45)] motion-reduce:animate-none",
          isQueued &&
            "animate-spin [animation-duration:4s] motion-reduce:animate-none",
          isWaiting && "drop-shadow-[0_0_4px_rgba(251,191,36,0.45)]",
        )}
      >
        {isSpinning ? (
          <>
            <circle
              cx="14"
              cy="14"
              r="12"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="2.2"
            />
            <circle
              cx="14"
              cy="14"
              r="12"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="26 50"
            />
          </>
        ) : isQueued ? (
          <circle
            cx="14"
            cy="14"
            r="12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="4 4.5"
          />
        ) : (
          <circle
            cx="14"
            cy="14"
            r="12"
            stroke="currentColor"
            strokeWidth={isWaiting || isFailed ? "2.2" : "1.8"}
          />
        )}
      </svg>

      {isWaiting && (
        <span
          aria-hidden="true"
          data-t3-status-indicator="waiting"
          className="pointer-events-none absolute -top-1 -right-1 z-10 flex size-2 items-center justify-center"
        >
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400/75 motion-reduce:animate-none" />
          <span
            className={cn(
              "relative inline-flex size-1.5 rounded-full bg-amber-400 ring-[1.5px] ring-board-card",
              badgeRingClassName,
            )}
          />
        </span>
      )}

      {isFailed && (
        <span
          aria-hidden="true"
          data-t3-status-indicator={status}
          className={cn(
            "pointer-events-none absolute -top-1 -right-1 z-10 inline-flex size-2 rounded-full ring-[1.5px] ring-board-card",
            status === "failed" ? "bg-rose-500" : "bg-orange-400",
            badgeRingClassName,
          )}
        />
      )}

      {isCompleted && (
        <span
          aria-hidden="true"
          data-t3-status-indicator="completed"
          className={cn(
            "pointer-events-none absolute -top-1 -right-1 z-10 inline-flex size-1.5 rounded-full bg-emerald-400 ring-[1.5px] ring-board-card",
            badgeRingClassName,
          )}
        />
      )}
    </>
  );
}

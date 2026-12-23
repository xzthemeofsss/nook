import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import { useLocalDay } from "@/hooks/use-local-day";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { buildWeek } from "./build-week";

type WeekStripProps = {
  tasks: AssignedTask[];
  workspaceId: string;
};

const VISIBLE_TASKS_PER_DAY = 2;

export function WeekStrip({ tasks, workspaceId }: WeekStripProps) {
  const { t } = useTranslation();
  const day = useLocalDay();
  const week = useMemo(() => buildWeek(tasks, new Date(day)), [tasks, day]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLLIElement>(null);

  // On narrow screens the strip scrolls; open it centred on today rather than
  // on the oldest past day.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const today = todayRef.current;
    if (!scroller || !today) return;
    scroller.scrollLeft =
      today.offsetLeft - (scroller.clientWidth - today.offsetWidth) / 2;
  }, [day]);

  return (
    <div
      ref={scrollerRef}
      className="relative overflow-x-auto rounded-[10px] border border-border/80 bg-card/80 shadow-xs/5"
    >
      <ol className="flex min-w-[46rem] divide-x divide-border/70">
        {week.map((day) => (
          <li
            key={day.date.toISOString()}
            ref={day.isToday ? todayRef : undefined}
            className={cn(
              "flex min-h-27 min-w-0 flex-1 flex-col gap-2 px-3 py-2.5",
              day.isToday && "bg-selected/45 dark:bg-selected/55",
            )}
          >
            <div className="flex items-center gap-1.5 text-xs">
              {day.isToday ? (
                <>
                  <span className="font-semibold text-foreground">
                    {t("workspace:myWork.due.today")}
                  </span>
                  {day.tasks.length > 0 && (
                    <span className="flex size-4.5 items-center justify-center rounded-full bg-primary font-semibold text-[11px] text-primary-foreground tabular-nums">
                      {day.tasks.length}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="font-medium text-muted-foreground">
                    {formatDate(day.date, { weekday: "short" })}
                  </span>
                  <span className="text-muted-foreground/80 tabular-nums">
                    {formatDate(day.date, { day: "numeric" })}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-col gap-1">
              {day.tasks.slice(0, VISIBLE_TASKS_PER_DAY).map((task) => (
                <Link
                  key={task.id}
                  to="/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId"
                  params={{
                    workspaceId,
                    projectId: task.projectId,
                    taskId: task.id,
                  }}
                  className={cn(
                    "flex flex-col gap-0.5 rounded-[6px] border px-2 py-1.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    day.isPast
                      ? "border-destructive/20 bg-destructive/8 hover:bg-destructive/12"
                      : day.isToday
                        ? "border-border/80 bg-canvas hover:bg-accent/60"
                        : "border-border/60 bg-muted/50 hover:border-border/80 hover:bg-muted/80",
                  )}
                >
                  <span
                    className={cn(
                      "font-medium text-[11px]",
                      day.isPast
                        ? "text-destructive-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {day.isPast
                      ? t("workspace:myWork.due.overdue")
                      : task.number == null
                        ? task.projectSlug
                        : `${task.projectSlug}-${task.number}`}
                  </span>
                  <span className="truncate text-foreground text-xs">
                    {task.title}
                  </span>
                </Link>
              ))}
              {day.tasks.length > VISIBLE_TASKS_PER_DAY && (
                <span className="px-2 font-medium text-[11px] text-muted-foreground">
                  {t("workspace:home.week.more", {
                    count: day.tasks.length - VISIBLE_TASKS_PER_DAY,
                  })}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

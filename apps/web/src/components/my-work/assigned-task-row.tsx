import { Link } from "@tanstack/react-router";
import type { FocusEventHandler } from "react";
import { LinkifiedText } from "@/components/shared/linkified-text";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import { cn } from "@/lib/cn";
import { getColumnIcon } from "@/lib/column";
import { getStatusDisplayLabel } from "@/lib/i18n/domain";
import { resolveLabelColor } from "@/lib/label-color";
import { getPriorityIcon } from "@/lib/priority";
import { DueDateText } from "./due-date-text";

type AssignedTaskRowProps = {
  task: AssignedTask;
  workspaceId: string;
  showLabels?: boolean;
  focused?: boolean;
  onFocus?: FocusEventHandler<HTMLAnchorElement>;
};

export function AssignedTaskRow({
  task,
  workspaceId,
  showLabels = false,
  focused = false,
  onFocus,
}: AssignedTaskRowProps) {
  return (
    <div
      className={cn(
        "relative flex h-11 items-center gap-2.5 rounded-[8px] px-(--row-inset) transition-colors hover:bg-accent/55",
        focused && "ring-1 ring-board-card-focus ring-inset",
      )}
    >
      <Link
        to="/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId"
        params={{ workspaceId, projectId: task.projectId, taskId: task.id }}
        data-task-id={task.id}
        data-shortcut-surface=""
        onFocus={onFocus}
        aria-label={task.title}
        className="absolute inset-0 rounded-[8px] outline-none focus-visible:bg-accent/55"
      />
      <span className="pointer-events-none flex w-4 shrink-0 justify-center [&_svg]:size-3.5">
        {getPriorityIcon(task.priority)}
      </span>
      <span className="pointer-events-none hidden w-16 shrink-0 truncate font-medium text-muted-foreground text-xs tabular-nums sm:block">
        {task.number == null
          ? task.projectSlug
          : `${task.projectSlug}-${task.number}`}
      </span>
      <span
        className="pointer-events-none shrink-0"
        title={getStatusDisplayLabel(task.status, task.statusName ?? undefined)}
      >
        {getColumnIcon(task.status, false, task.statusIcon)}
      </span>
      <span className="pointer-events-none min-w-0 flex-1 truncate text-foreground text-[13px] font-medium">
        <LinkifiedText
          text={task.title}
          stopPropagation
          linkClassName="pointer-events-auto relative z-10"
        />
      </span>
      {showLabels && task.labels.length > 0 && (
        <span className="pointer-events-none hidden w-44 shrink-0 items-center justify-end gap-1.5 overflow-hidden xl:flex">
          {task.labels.slice(0, 2).map((label) => (
            <span
              key={label.id}
              className="inline-flex h-5.5 min-w-0 items-center gap-1.5 rounded-full border border-border/80 bg-card/80 px-2 font-medium text-muted-foreground text-[11.5px]"
            >
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: resolveLabelColor(label.color) }}
              />
              <span className="truncate">{label.name}</span>
            </span>
          ))}
        </span>
      )}
      <span className="pointer-events-none hidden h-5.5 max-w-36 shrink-0 items-center truncate rounded-full border border-border/80 bg-card/80 px-2 font-medium text-muted-foreground text-[11.5px] sm:inline-flex">
        <span className="truncate">{task.projectName}</span>
      </span>
      <DueDateText
        dueDate={task.dueDate}
        className="pointer-events-none shrink-0 text-right sm:w-20"
      />
    </div>
  );
}

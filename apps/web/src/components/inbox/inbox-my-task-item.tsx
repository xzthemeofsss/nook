import { DueDateText } from "@/components/my-work/due-date-text";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import { cn } from "@/lib/cn";
import { getColumnIcon } from "@/lib/column";
import { getStatusDisplayLabel } from "@/lib/i18n/domain";
import { getPriorityIcon } from "@/lib/priority";

type InboxMyTaskItemProps = {
  task: AssignedTask;
  isSelected: boolean;
  onSelect: (task: AssignedTask) => void;
};

export function InboxMyTaskItem({
  task,
  isSelected,
  onSelect,
}: InboxMyTaskItemProps) {
  const ticketId =
    task.number == null
      ? task.projectSlug
      : `${task.projectSlug}-${task.number}`;

  return (
    <li>
      <button
        type="button"
        data-my-task-id={task.id}
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect(task)}
        className={cn(
          "flex min-h-14 w-full cursor-pointer items-start gap-2.5 rounded-[8px] px-(--row-inset) py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          isSelected ? "bg-selected" : "hover:bg-accent/55",
        )}
      >
        <span
          className="mt-0.5 shrink-0"
          title={getStatusDisplayLabel(
            task.status,
            task.statusName ?? undefined,
          )}
        >
          {getColumnIcon(task.status, false, task.statusIcon)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {ticketId}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-[13px] text-foreground">
              {task.title}
            </span>
            <span className="flex shrink-0 items-center [&_svg]:size-3.5">
              {getPriorityIcon(task.priority)}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate text-muted-foreground">
              {task.projectName}
            </span>
            <DueDateText dueDate={task.dueDate} className="shrink-0" />
          </span>
        </span>
      </button>
    </li>
  );
}

import type { ComponentProps, ReactNode } from "react";
import { LinkifiedText } from "@/components/shared/linkified-text";
import { cn } from "@/lib/cn";
import { sectionIdClass, sectionRowClass } from "./section-row-class";

type TaskReferenceRowProps = ComponentProps<"div"> & {
  status: ReactNode;
  displayId: string | null;
  title: string;
  done: boolean;
  onOpen: () => void;
  tag?: ReactNode;
  assignee: ReactNode;
  action?: ReactNode;
};

export function TaskReferenceRow({
  status,
  displayId,
  title,
  done,
  onOpen,
  tag,
  assignee,
  action,
  className,
  ...props
}: TaskReferenceRowProps) {
  return (
    <div
      className={cn(sectionRowClass, "cursor-default", className)}
      {...props}
    >
      {status}
      <span className={sectionIdClass}>{displayId}</span>
      <div className="relative min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpen}
          aria-label={title}
          className="absolute inset-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span
          className={cn(
            "pointer-events-none block text-left text-[13px] max-sm:line-clamp-2 sm:truncate",
            done
              ? "text-muted-foreground line-through"
              : "text-foreground/85 group-hover:text-foreground",
          )}
        >
          <LinkifiedText
            text={title}
            stopPropagation
            linkClassName="pointer-events-auto relative z-10"
          />
        </span>
      </div>
      {tag}
      {assignee}
      {action}
    </div>
  );
}

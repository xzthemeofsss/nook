import { Bot } from "lucide-react";
import { UnassignedAvatar } from "@/components/common/unassigned-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/get-initials";

type AssigneeAvatarProps = {
  name: string | null | undefined;
  image: string | null | undefined;
  assigned: boolean;
  isAgent?: boolean;
  className?: string;
  fallbackClassName?: string;
};

export function AssigneeAvatar({
  name,
  image,
  assigned,
  isAgent = false,
  className,
  fallbackClassName,
}: AssigneeAvatarProps) {
  if (!assigned) {
    return <UnassignedAvatar className={cn("size-4.5", className)} />;
  }

  return (
    <Avatar className={cn("size-4.5 shrink-0", className)}>
      <AvatarImage src={image ?? ""} alt="" />
      <AvatarFallback
        className={cn(
          isAgent
            ? "border border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
            : "border border-avatar-border bg-avatar font-semibold text-[8px] text-avatar-foreground",
          fallbackClassName,
        )}
      >
        {isAgent ? (
          <Bot className="size-2.5" aria-hidden="true" />
        ) : (
          getInitials(name)
        )}
      </AvatarFallback>
    </Avatar>
  );
}

import type { AgentKind } from "@kaneo/permissions";
import { Bot } from "lucide-react";
import { UnassignedAvatar } from "@/components/common/unassigned-avatar";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { T3ThreadStatus } from "@/fetchers/t3-code-integration/types";
import { AGENT_KIND_META, getMachineBadgeDisplay } from "@/lib/agent-kind";
import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/get-initials";
import { AssigneeStatusRing } from "./assignee-status-ring";

type AssigneeAvatarProps = {
  name: string | null | undefined;
  image: string | null | undefined;
  assigned: boolean;
  isAgent?: boolean;
  agentKind?: AgentKind | null;
  machineName?: string | null;
  t3Status?: T3ThreadStatus | null;
  className?: string;
  fallbackClassName?: string;
  badgeRingClassName?: string;
};

export function AssigneeAvatar({
  name,
  image,
  assigned,
  isAgent = false,
  agentKind = null,
  machineName = null,
  t3Status = null,
  className,
  fallbackClassName,
  badgeRingClassName,
}: AssigneeAvatarProps) {
  if (!assigned) {
    return <UnassignedAvatar className={cn("size-4.5", className)} />;
  }

  const kindMeta = isAgent && agentKind ? AGENT_KIND_META[agentKind] : null;
  const machineBadge = getMachineBadgeDisplay(machineName);

  const avatar = (
    <Avatar className={cn("size-4.5 shrink-0", className)}>
      <AvatarImage src={image ?? ""} alt="" />
      <AvatarFallback
        className={cn(
          kindMeta
            ? kindMeta.avatarClassName
            : isAgent
              ? "border border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
              : "border border-avatar-border bg-avatar font-semibold text-[8px] text-avatar-foreground",
          fallbackClassName,
        )}
      >
        {kindMeta ? (
          <AgentKindIcon
            kind={kindMeta.id}
            className={kindMeta.id === "t3" ? "h-[9px] w-[13px]" : "size-2.5"}
          />
        ) : isAgent ? (
          <Bot className="size-2.5" aria-hidden="true" />
        ) : (
          getInitials(name)
        )}
      </AvatarFallback>
    </Avatar>
  );

  if (!machineBadge && !t3Status) {
    return avatar;
  }

  return (
    <span className="relative inline-flex shrink-0">
      {t3Status && (
        <AssigneeStatusRing
          status={t3Status}
          badgeRingClassName={badgeRingClassName}
        />
      )}
      {avatar}
      {machineBadge && (
        <span
          aria-hidden="true"
          data-machine-badge={machineBadge.name}
          className={cn(
            "pointer-events-none absolute -right-1 -bottom-0.5 z-10 flex h-[11px] min-w-[11px] items-center justify-center rounded-[4px] px-0.5 font-mono text-[7.5px] leading-none font-bold ring-[1.5px] ring-board-card",
            machineBadge.toneClassName,
            badgeRingClassName,
          )}
        >
          {machineBadge.text}
        </span>
      )}
    </span>
  );
}

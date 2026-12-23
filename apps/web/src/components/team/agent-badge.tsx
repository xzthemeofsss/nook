import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

type AgentBadgeProps = {
  size?: "xs" | "sm";
  className?: string;
};

export function AgentBadge({ size = "sm", className }: AgentBadgeProps) {
  const { t } = useTranslation();

  return (
    <Badge
      variant="outline"
      size="sm"
      className={cn(
        "shrink-0 border-violet-500/30 bg-violet-500/10 font-medium text-violet-700 dark:text-violet-300",
        size === "xs"
          ? "h-4 gap-0.5 px-1 text-[10px] leading-none [&_svg]:size-2.5"
          : "h-5 gap-1 px-1.5 text-[11px] leading-none [&_svg]:size-3",
        className,
      )}
    >
      <Bot aria-hidden="true" />
      <span>{t("team:roles.agent", { defaultValue: "Agent" })}</span>
    </Badge>
  );
}

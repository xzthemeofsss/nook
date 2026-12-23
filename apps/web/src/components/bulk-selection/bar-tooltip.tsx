import type { ReactElement } from "react";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ShortcutId } from "@/lib/shortcuts/catalog";
import { useCompactBar } from "./use-compact-bar";

type BarTooltipProps = {
  label: string;
  shortcutId?: ShortcutId;
  children: ReactElement;
};

export function BarTooltip({ label, shortcutId, children }: BarTooltipProps) {
  const compact = useCompactBar();
  if (!compact && !shortcutId) return children;
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="top" className="flex items-center gap-2">
        <span>{label}</span>
        {shortcutId && <ShortcutKeys id={shortcutId} tone="tooltip" />}
      </TooltipContent>
    </Tooltip>
  );
}

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type SettingsCardProps = ComponentProps<"div"> & {
  tone?: "default" | "danger";
};

export function SettingsCard({
  tone = "default",
  className,
  ...props
}: SettingsCardProps) {
  return (
    <div
      className={cn(
        "settings-card overflow-hidden rounded-[10px] bg-card shadow-canvas ring-1",
        tone === "danger" ? "ring-destructive/20" : "ring-border",
        className,
      )}
      {...props}
    />
  );
}

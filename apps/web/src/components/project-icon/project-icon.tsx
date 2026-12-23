import icons from "@/constants/project-icons";
import { cn } from "@/lib/cn";
import {
  getProjectIconColorCss,
  parseProjectIcon,
  resolveProjectIconImageSrc,
} from "@/lib/project-icon";

type ProjectIconProps = {
  icon?: string | null;
  className?: string;
};

export function ProjectIcon({ icon, className }: ProjectIconProps) {
  const spec = parseProjectIcon(icon);

  if (spec.kind === "image") {
    return (
      <img
        src={resolveProjectIconImageSrc(spec.src)}
        alt=""
        aria-hidden="true"
        data-project-icon-kind="image"
        className={cn("size-4 shrink-0 rounded-[4px] object-cover", className)}
      />
    );
  }

  if (spec.kind === "emoji") {
    return (
      <span
        aria-hidden="true"
        data-project-icon-kind="emoji"
        className={cn(
          "inline-flex size-4 shrink-0 select-none items-center justify-center text-[0.95em] leading-none",
          className,
        )}
      >
        {spec.emoji}
      </span>
    );
  }

  const Icon = icons[spec.name];
  const color = getProjectIconColorCss(spec.color);

  return (
    <Icon
      aria-hidden="true"
      data-project-icon-kind="lucide"
      data-project-icon-name={spec.name}
      data-project-icon-color={spec.color ?? undefined}
      className={cn("size-4 shrink-0", className)}
      style={color ? { color } : undefined}
    />
  );
}

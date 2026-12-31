import { parseExternalLinks } from "@kaneo/editor";
import type { KeyboardEvent, ReactNode } from "react";
import { stopCardEvents } from "@/components/task-chips/stop-card-events";
import { cn } from "@/lib/cn";

type LinkifiedTextProps = {
  text: string;
  stopPropagation?: boolean;
  linkClassName?: string;
};

const stopCardLinkEvents = {
  ...stopCardEvents,
  onKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => {
    event.stopPropagation();
  },
};

export function LinkifiedText({
  text,
  stopPropagation = false,
  linkClassName,
}: LinkifiedTextProps) {
  const segments = parseExternalLinks(text);
  if (segments.length === 0) return null;
  if (segments.length === 1 && segments[0].kind === "text") {
    return <>{text}</>;
  }

  let offset = 0;
  const nodes: ReactNode[] = [];

  for (const segment of segments) {
    const start = offset;
    offset += segment.text.length;

    if (segment.kind === "text") {
      nodes.push(<span key={`text-${start}`}>{segment.text}</span>);
      continue;
    }

    nodes.push(
      <a
        key={`link-${start}-${segment.href}`}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        title={segment.href}
        className={cn(
          "text-info-foreground underline decoration-current/45 underline-offset-[3px] transition-colors hover:decoration-current",
          linkClassName,
        )}
        {...(stopPropagation ? stopCardLinkEvents : undefined)}
      >
        {segment.text}
      </a>,
    );
  }

  return <>{nodes}</>;
}

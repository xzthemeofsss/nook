import { normalizeExternalLinkUrl } from "@kaneo/editor";
import { type KeyboardEvent, useEffect, useState } from "react";
import { stopCardEvents } from "@/components/task-chips/stop-card-events";
import { useExternalLinkPreview } from "@/hooks/queries/external-link/use-external-link-preview";
import { cn } from "@/lib/cn";

type ExternalLinkInlineProps = {
  href: string;
  text: string;
  resolveTitle: boolean;
  stopPropagation: boolean;
  linkClassName?: string;
};

const stopCardLinkEvents = {
  ...stopCardEvents,
  onKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => {
    event.stopPropagation();
  },
};

export function ExternalLinkInline({
  href,
  text,
  resolveTitle,
  stopPropagation,
  linkClassName,
}: ExternalLinkInlineProps) {
  const { data: preview } = useExternalLinkPreview(href, resolveTitle);
  const resolvedTitle = resolveTitle ? preview?.title?.trim() || null : null;
  const safeFaviconUrl =
    resolvedTitle && preview?.faviconUrl
      ? normalizeExternalLinkUrl(preview.faviconUrl)
      : null;
  const [faviconFailed, setFaviconFailed] = useState(false);

  useEffect(() => {
    setFaviconFailed(false);
  }, [safeFaviconUrl]);

  const tooltipTitle = resolvedTitle
    ? preview?.fullTitle?.trim() || resolvedTitle
    : null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={tooltipTitle ? `${tooltipTitle}\n${href}` : href}
      className={cn(
        resolvedTitle
          ? "inline-flex max-w-[min(18rem,100%)] items-center gap-1 rounded-[5px] border border-border/70 bg-accent/45 px-1.5 py-[0.06em] align-baseline font-medium text-[0.92em] leading-[1.35] text-foreground/90 no-underline transition-colors hover:border-border hover:bg-accent/75 hover:text-foreground"
          : "text-info-foreground underline decoration-current/45 underline-offset-[3px] transition-colors hover:decoration-current",
        linkClassName,
      )}
      {...(stopPropagation ? stopCardLinkEvents : undefined)}
    >
      {resolvedTitle ? (
        <>
          {safeFaviconUrl && !faviconFailed ? (
            <img
              src={safeFaviconUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFaviconFailed(true)}
              className="size-[0.9em] shrink-0 rounded-[2px]"
            />
          ) : null}
          <span className="min-w-0 truncate">{resolvedTitle}</span>
        </>
      ) : (
        text
      )}
    </a>
  );
}

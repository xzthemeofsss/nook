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

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={resolvedTitle ? `${resolvedTitle}\n${href}` : href}
      className={cn(
        "text-info-foreground underline decoration-current/45 underline-offset-[3px] transition-colors hover:decoration-current",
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
              className="mr-1 inline-block size-[0.9em] align-[-0.12em] rounded-[2px]"
            />
          ) : null}
          {resolvedTitle}
        </>
      ) : (
        text
      )}
    </a>
  );
}

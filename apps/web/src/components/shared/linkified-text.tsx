import { parseExternalLinks } from "@kaneo/editor";
import type { ReactNode } from "react";
import { ExternalLinkInline } from "./external-link-inline";

type LinkifiedTextProps = {
  text: string;
  stopPropagation?: boolean;
  linkClassName?: string;
  resolveTitles?: boolean;
};

export function LinkifiedText({
  text,
  stopPropagation = false,
  linkClassName,
  resolveTitles = true,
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
      <ExternalLinkInline
        key={`link-${start}-${segment.href}`}
        href={segment.href}
        text={segment.text}
        resolveTitle={resolveTitles}
        stopPropagation={stopPropagation}
        linkClassName={linkClassName}
      />,
    );
  }

  return <>{nodes}</>;
}

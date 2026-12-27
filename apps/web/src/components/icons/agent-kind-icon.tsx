import type { AgentKind } from "@kaneo/permissions";
import type { SVGProps } from "react";
import { T3CodeWordmark } from "./t3-code-icon";

export function AlmaIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path
        d="M12 3.2L14.4 9.6L20.8 12L14.4 14.4L12 20.8L9.6 14.4L3.2 12L9.6 9.6L12 3.2Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CodexIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path
        d="M8.5 7.5L4 12L8.5 16.5M15.5 7.5L20 12L15.5 16.5M13.5 5.5L10.5 18.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PiIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path
        d="M5 7.5H19M9 7.5V17.5M15 7.5V15.5C15 16.8 15.8 17.5 17 17.5H18"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AgentKindIcon({
  kind,
  className,
}: {
  kind: AgentKind;
  className?: string;
}) {
  switch (kind) {
    case "t3":
      return <T3CodeWordmark className={className} />;
    case "alma":
      return <AlmaIcon className={className} />;
    case "codex":
      return <CodexIcon className={className} />;
    case "pi":
      return <PiIcon className={className} />;
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

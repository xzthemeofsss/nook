import type { SVGProps } from "react";

export function T3CodeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M7.5 9.5h4" />
      <path d="M9.5 9.5v5.5" />
      <path d="M13.5 9.5h2.5a1.5 1.5 0 0 1 0 3h-1.5" />
      <path d="M14.5 12.5H16a1.5 1.5 0 0 1 0 3h-2.5" />
    </svg>
  );
}

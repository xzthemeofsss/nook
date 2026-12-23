import icons, { type ProjectIconName } from "@/constants/project-icons";
import { getApiUrl } from "@/fetchers/get-api-url";

export const DEFAULT_PROJECT_ICON = "Layout" as const;
export const PROJECT_ICON_URL_PREFIX = "/api/project/icon/";

export const PROJECT_ICON_COLORS = [
  {
    id: "slate",
    color: "var(--color-slate-500)",
    labelKey: "common:projectIcon.colors.slate",
  },
  {
    id: "red",
    color: "var(--color-red-500)",
    labelKey: "common:projectIcon.colors.red",
  },
  {
    id: "orange",
    color: "var(--color-orange-500)",
    labelKey: "common:projectIcon.colors.orange",
  },
  {
    id: "amber",
    color: "var(--color-amber-500)",
    labelKey: "common:projectIcon.colors.amber",
  },
  {
    id: "green",
    color: "var(--color-green-500)",
    labelKey: "common:projectIcon.colors.green",
  },
  {
    id: "emerald",
    color: "var(--color-emerald-500)",
    labelKey: "common:projectIcon.colors.emerald",
  },
  {
    id: "cyan",
    color: "var(--color-cyan-500)",
    labelKey: "common:projectIcon.colors.cyan",
  },
  {
    id: "blue",
    color: "var(--color-blue-500)",
    labelKey: "common:projectIcon.colors.blue",
  },
  {
    id: "indigo",
    color: "var(--color-indigo-500)",
    labelKey: "common:projectIcon.colors.indigo",
  },
  {
    id: "violet",
    color: "var(--color-violet-500)",
    labelKey: "common:projectIcon.colors.violet",
  },
  {
    id: "pink",
    color: "var(--color-pink-500)",
    labelKey: "common:projectIcon.colors.pink",
  },
  {
    id: "rose",
    color: "var(--color-rose-500)",
    labelKey: "common:projectIcon.colors.rose",
  },
] as const;

export type ProjectIconColor = (typeof PROJECT_ICON_COLORS)[number]["id"];

export type ProjectIconSpec =
  | {
      readonly kind: "lucide";
      readonly name: ProjectIconName;
      readonly color: ProjectIconColor | null;
    }
  | {
      readonly kind: "emoji";
      readonly emoji: string;
    }
  | {
      readonly kind: "image";
      readonly src: string;
    };

const COLOR_MAP: Record<ProjectIconColor, string> = Object.fromEntries(
  PROJECT_ICON_COLORS.map((entry) => [entry.id, entry.color]),
) as Record<ProjectIconColor, string>;

const EMOJI_PATTERN =
  /\p{Extended_Pictographic}|\u20E3|\p{Regional_Indicator}{2}/u;
const graphemeSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

export function isProjectIconName(value: string): value is ProjectIconName {
  return Object.hasOwn(icons, value);
}

export function isProjectIconColor(value: string): value is ProjectIconColor {
  return Object.hasOwn(COLOR_MAP, value);
}

export function isUploadedProjectIconUrl(
  value: string | null | undefined,
): boolean {
  if (!value?.startsWith(PROJECT_ICON_URL_PREFIX)) return false;
  const iconId = value.slice(PROJECT_ICON_URL_PREFIX.length);
  return iconId.length > 0 && !/[/?#]/.test(iconId);
}

function isPreviewBlobUrl(value: string): boolean {
  return value.startsWith("blob:");
}

export function resolveProjectIconImageSrc(src: string): string {
  if (src.startsWith("/api/")) {
    return getApiUrl(src.slice("/api/".length));
  }
  return src;
}

export function extractSingleEmoji(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 32) return null;
  if (!EMOJI_PATTERN.test(trimmed)) return null;

  if (graphemeSegmenter) {
    let count = 0;
    let first = "";
    for (const { segment } of graphemeSegmenter.segment(trimmed)) {
      count += 1;
      if (count > 1) return null;
      first = segment;
    }
    return count === 1 && EMOJI_PATTERN.test(first) ? first : null;
  }

  return trimmed;
}

export function parseProjectIcon(
  raw: string | null | undefined,
): ProjectIconSpec {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return { kind: "lucide", name: DEFAULT_PROJECT_ICON, color: null };
  }

  if (isUploadedProjectIconUrl(trimmed) || isPreviewBlobUrl(trimmed)) {
    return { kind: "image", src: trimmed };
  }

  if (trimmed.startsWith("emoji:")) {
    const emoji = extractSingleEmoji(trimmed.slice("emoji:".length));
    if (emoji) {
      return { kind: "emoji", emoji };
    }
  }

  const colonIndex = trimmed.indexOf(":");
  if (colonIndex > 0) {
    const maybeName = trimmed.slice(0, colonIndex);
    const maybeColor = trimmed.slice(colonIndex + 1);
    if (isProjectIconName(maybeName) && isProjectIconColor(maybeColor)) {
      return { kind: "lucide", name: maybeName, color: maybeColor };
    }
  }

  if (isProjectIconName(trimmed)) {
    return { kind: "lucide", name: trimmed, color: null };
  }

  const emoji = extractSingleEmoji(trimmed);
  if (emoji) {
    return { kind: "emoji", emoji };
  }

  return { kind: "lucide", name: DEFAULT_PROJECT_ICON, color: null };
}

export function formatProjectIcon(spec: ProjectIconSpec): string {
  switch (spec.kind) {
    case "emoji":
      return spec.emoji;
    case "image":
      return spec.src;
    case "lucide":
      return spec.color ? `${spec.name}:${spec.color}` : spec.name;
    default: {
      const _exhaustive: never = spec;
      return _exhaustive;
    }
  }
}

export function isDefaultProjectIcon(raw: string | null | undefined): boolean {
  const spec = parseProjectIcon(raw);
  return (
    spec.kind === "lucide" &&
    spec.name === DEFAULT_PROJECT_ICON &&
    spec.color === null
  );
}

export function getProjectIconColorCss(
  color: ProjectIconColor | null,
): string | undefined {
  return color ? COLOR_MAP[color] : undefined;
}

export function getProjectIconLabel(
  raw: string | null | undefined,
  customImageLabel = "Custom image",
): string {
  const spec = parseProjectIcon(raw);
  switch (spec.kind) {
    case "emoji":
      return spec.emoji;
    case "image":
      return customImageLabel;
    case "lucide":
      return spec.name;
    default: {
      const _exhaustive: never = spec;
      return _exhaustive;
    }
  }
}

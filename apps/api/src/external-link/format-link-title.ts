const DEFAULT_MAX_VISUAL_UNITS = 52;
const MAX_FULL_TITLE_LENGTH = 160;
const MIN_REMAINING_TITLE_UNITS = 4;
const MIN_FIRST_SENTENCE_UNITS = 14;
const ASCII_WORD_BOUNDARY_LOOKBACK = 8;

const WIDE_CHAR_REGEX =
  /[\u1100-\u115F\u2E80-\u303E\u3040-\u33FF\u3400-\u4DBF\u4E00-\uA4CF\uA960-\uA97F\uAC00-\uD7FF\uF900-\uFAFF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]|\p{Extended_Pictographic}/u;

const ASCII_WORD_CHAR_REGEX = /[A-Za-z0-9]/;
const TRAILING_OPEN_OR_CONNECTOR_REGEX =
  /[\s([{"'「『【《（\-–—·:,;/\\、，：]+$/u;

const KNOWN_TRAILING_BRAND_PATTERNS: readonly RegExp[] = [
  /\s*[-–—|·]\s*GitHub$/i,
  /\s*[-–—|·]\s*GitLab$/i,
  /\s*[-–—|·]\s*YouTube$/i,
  /_哔哩哔哩_bilibili$/i,
  /\s*[-–—|·_]\s*哔哩哔哩$/i,
  /\s*[-–—|·_]\s*bilibili$/i,
  /\s*[-–—|·]\s*知乎专栏$/,
  /\s*[-–—|·]\s*知乎$/,
  /\s*[-–—|·]\s*稀土掘金$/,
  /\s*[-–—|·]\s*掘金$/,
  /\s*[-–—|·]\s*少数派$/,
  /\s*[-–—|·]\s*sspai$/i,
  /\s*[-–—|·]\s*V2EX$/i,
  /\s*[-–—|·]\s*飞书云文档$/,
  /\s*[-–—|·]\s*飞书文档$/,
  /\s*[-–—|·]\s*飞书$/,
  /\s*[-–—|·]\s*Lark Docs$/i,
  /\s*[-–—|·]\s*Lark$/i,
  /\s*[-–—|·]\s*Notion$/i,
  /\s*[-–—|·]\s*Figma$/i,
  /\s*[-–—|·]\s*Linear$/i,
  /\s*[-–—|·]\s*MDN Web Docs$/i,
  /\s*[-–—|·]\s*MDN$/i,
  /\s*[-–—|·]\s*Wikipedia$/i,
  /\s*[-–—|·]\s*维基百科(?:[，,\s].*)?$/,
  /\s*[-–—|·]\s*Stack Overflow$/i,
  /\s*[-–—|·]\s*Server Fault$/i,
  /\s*[-–—|·]\s*Super User$/i,
  /\s*[-–—|·]\s*Hacker News$/i,
  /\s*[-–—|·]\s*npm$/i,
  /\s*[-–—|·]\s*PyPI$/i,
  /\s*[-–—|·]\s*crates\.io(?::\s*Rust Package Registry)?$/i,
  /\s*[-–—|·]\s*pkg\.go\.dev$/i,
  /\s*[-–—|·]\s*(?:语雀|Yuque)$/i,
  /\s*[-–—|·]\s*(?:CSDN博客|博客园|简书|SegmentFault\s*思否|思否)$/i,
  /\s*[-–—|·]\s*Google (?:Docs|Sheets|Slides)$/i,
  /\s*[-–—|·]\s*(?:Confluence|Jira)$/i,
  /\s*[-–—|·]\s*(?:Vercel|Cloudflare Docs)$/i,
  /\s+\/\s+(?:X|Twitter)$/i,
];

const KNOWN_LEADING_BRAND_PATTERNS: readonly RegExp[] = [
  /^GitHub\s*[-–—|·:]\s+/i,
];

const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);
const GITHUB_RESERVED_TOP_SEGMENTS = new Set([
  "about",
  "apps",
  "codespaces",
  "collections",
  "copilot",
  "enterprise",
  "events",
  "explore",
  "features",
  "gist",
  "issues",
  "login",
  "marketplace",
  "new",
  "notifications",
  "organizations",
  "orgs",
  "pricing",
  "pulls",
  "search",
  "security",
  "settings",
  "signup",
  "sponsors",
  "topics",
  "trending",
  "users",
]);

const GITLAB_HOSTS = new Set(["gitlab.com", "www.gitlab.com"]);
const GITLAB_WORK_ITEM_PATH_REGEX =
  /^\/(.+?)\/-\/(issues|merge_requests)\/(\d+)(?:\/|$)/i;

const X_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "mobile.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
  "fxtwitter.com",
  "www.fxtwitter.com",
  "vxtwitter.com",
  "www.vxtwitter.com",
]);
const X_STATUS_PATH_REGEX = /^\/([A-Za-z0-9_]{1,30})\/status\/(\d+)(?:\/|$)/i;

export type ConciseLinkTitleInput = {
  url: URL;
  rawTitle: string;
  siteName?: string | null;
};

export type FormattedLinkTitle = {
  title: string;
  fullTitle: string;
};

type SiteTemplate = {
  readonly name: string;
  readonly match: (url: URL) => boolean;
  readonly format: (input: ConciseLinkTitleInput) => FormattedLinkTitle | null;
};

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function capFullTitle(
  value: string,
  maxLength = MAX_FULL_TITLE_LENGTH,
): string {
  const normalized = collapseWhitespace(value);
  const chars = Array.from(normalized);
  if (chars.length <= maxLength) {
    return normalized;
  }
  return `${chars
    .slice(0, maxLength - 1)
    .join("")
    .trimEnd()}…`;
}

function charVisualWidth(char: string): number {
  const codePoint = char.codePointAt(0);
  if (codePoint !== undefined && codePoint <= 0x7f) {
    return 1;
  }
  return WIDE_CHAR_REGEX.test(char) ? 2 : 1;
}

function visualWidth(text: string): number {
  let total = 0;
  for (const char of Array.from(text)) {
    total += charVisualWidth(char);
  }
  return total;
}

function isSubstantialTitle(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 && visualWidth(trimmed) >= MIN_REMAINING_TITLE_UNITS
  );
}

export function truncateVisual(
  text: string,
  maxUnits = DEFAULT_MAX_VISUAL_UNITS,
): string {
  const normalized = collapseWhitespace(text);
  if (!normalized) return "";
  if (maxUnits <= 1) return "…";

  const chars = Array.from(normalized);
  let totalUnits = 0;
  for (const char of chars) {
    totalUnits += charVisualWidth(char);
  }
  if (totalUnits <= maxUnits) {
    return normalized;
  }

  const budget = maxUnits - 1;
  let usedUnits = 0;
  let cutIndex = 0;

  while (cutIndex < chars.length) {
    const width = charVisualWidth(chars[cutIndex]!);
    if (usedUnits + width > budget) break;
    usedUnits += width;
    cutIndex += 1;
  }

  if (
    cutIndex > 1 &&
    cutIndex < chars.length &&
    ASCII_WORD_CHAR_REGEX.test(chars[cutIndex - 1]!) &&
    ASCII_WORD_CHAR_REGEX.test(chars[cutIndex]!)
  ) {
    const minSearch = Math.max(1, cutIndex - ASCII_WORD_BOUNDARY_LOOKBACK);
    for (let idx = cutIndex - 1; idx >= minSearch; idx -= 1) {
      if (/\s/.test(chars[idx]!)) {
        cutIndex = idx;
        break;
      }
    }
  }

  const rawSlice = chars.slice(0, cutIndex).join("");
  const cleanedSlice =
    rawSlice.replace(TRAILING_OPEN_OR_CONNECTOR_REGEX, "") ||
    rawSlice.trimEnd();

  return `${cleanedSlice}…`;
}

export function stripBrandAffixes(
  title: string,
  siteName?: string | null,
): string {
  let current = collapseWhitespace(title);
  if (!current) return "";

  for (let pass = 0; pass < 2; pass += 1) {
    let changed = false;

    for (const pattern of KNOWN_TRAILING_BRAND_PATTERNS) {
      const candidate = current.replace(pattern, "").trim();
      if (candidate !== current && isSubstantialTitle(candidate)) {
        current = candidate;
        changed = true;
        break;
      }
    }

    for (const pattern of KNOWN_LEADING_BRAND_PATTERNS) {
      const candidate = current.replace(pattern, "").trim();
      if (candidate !== current && isSubstantialTitle(candidate)) {
        current = candidate;
        changed = true;
        break;
      }
    }

    if (!changed) break;
  }

  const normalizedSiteName = siteName ? collapseWhitespace(siteName) : "";
  if (normalizedSiteName) {
    const escaped = escapeRegExp(normalizedSiteName);
    const trailingSitePattern = new RegExp(
      `(?:\\s+(?:[-–—|·]|::)\\s+|_)${escaped}$`,
      "i",
    );
    const afterTrailing = current.replace(trailingSitePattern, "").trim();
    if (afterTrailing !== current && isSubstantialTitle(afterTrailing)) {
      current = afterTrailing;
    }

    const leadingSitePattern = new RegExp(
      `^${escaped}(?:\\s+(?:[-–—|·]|::)\\s+|_)`,
      "i",
    );
    const afterLeading = current.replace(leadingSitePattern, "").trim();
    if (afterLeading !== current && isSubstantialTitle(afterLeading)) {
      current = afterLeading;
    }
  }

  return current;
}

function formatGitHubTitle({
  url,
  rawTitle,
  siteName,
}: ConciseLinkTitleInput): FormattedLinkTitle | null {
  const pathname = url.pathname;
  const cleanedFull = stripBrandAffixes(rawTitle, siteName);

  const issuePrMatch = pathname.match(
    /^\/([^/]+)\/([^/]+)\/(issues|pull|discussions)\/(\d+)(?:\/|$)/i,
  );
  if (issuePrMatch?.[1] && issuePrMatch[2] && issuePrMatch[4]) {
    const owner = safeDecodeURIComponent(issuePrMatch[1]);
    const repo = safeDecodeURIComponent(issuePrMatch[2]);
    const num = issuePrMatch[4];
    const prefix = `${owner}/${repo}#${num}`;

    let subject = cleanedFull
      .replace(/\s+·\s+[^·]+\s+·\s+Discussion\s+#\d+$/i, "")
      .replace(
        /(?:\s+by\s+\S+)?\s+·\s+(?:Issue|Pull Request|Discussion)\s+#\d+(?:\s+·\s+[^·]+)?$/i,
        "",
      )
      .trim();

    if (
      subject.toLowerCase() === `${owner}/${repo}`.toLowerCase() ||
      /^(?:Issue|Pull Request|Discussion)\s+#\d+$/i.test(subject)
    ) {
      subject = "";
    }

    const combined = subject ? `${prefix} ${subject}` : prefix;
    return {
      title: truncateVisual(combined, DEFAULT_MAX_VISUAL_UNITS),
      fullTitle: capFullTitle(combined),
    };
  }

  const commitMatch = pathname.match(
    /^\/([^/]+)\/([^/]+)\/commit\/([0-9a-f]{7,40})(?:\/|$)/i,
  );
  if (commitMatch?.[1] && commitMatch[2] && commitMatch[3]) {
    const owner = safeDecodeURIComponent(commitMatch[1]);
    const repo = safeDecodeURIComponent(commitMatch[2]);
    const shortSha = commitMatch[3].slice(0, 7);
    const base = `${owner}/${repo}@${shortSha}`;

    let subject = cleanedFull
      .replace(/\s+·\s+[^·]+@[0-9a-f]{7,40}$/i, "")
      .trim();

    if (
      subject.toLowerCase() === `${owner}/${repo}`.toLowerCase() ||
      subject.toLowerCase() === base.toLowerCase() ||
      subject.toLowerCase() === commitMatch[3].toLowerCase() ||
      subject.toLowerCase() === shortSha.toLowerCase()
    ) {
      subject = "";
    }

    const combined = subject ? `${base} ${subject}` : base;
    const includeSubjectInCompact =
      Boolean(subject) && visualWidth(base) + 1 <= DEFAULT_MAX_VISUAL_UNITS - 8;

    return {
      title: truncateVisual(
        includeSubjectInCompact ? combined : base,
        DEFAULT_MAX_VISUAL_UNITS,
      ),
      fullTitle: capFullTitle(combined),
    };
  }

  const releaseMatch = pathname.match(
    /^\/([^/]+)\/([^/]+)\/releases\/tag\/([^/]+)(?:\/|$)/i,
  );
  if (releaseMatch?.[1] && releaseMatch[2] && releaseMatch[3]) {
    const owner = safeDecodeURIComponent(releaseMatch[1]);
    const repo = safeDecodeURIComponent(releaseMatch[2]);
    const tag = safeDecodeURIComponent(releaseMatch[3]);
    const compact = `${owner}/${repo} ${tag}`;

    return {
      title: truncateVisual(compact, DEFAULT_MAX_VISUAL_UNITS),
      fullTitle: capFullTitle(cleanedFull || compact),
    };
  }

  const blobTreeMatch = pathname.match(
    /^\/([^/]+)\/([^/]+)\/(blob|tree)\/[^/]+\/(.+)$/i,
  );
  if (blobTreeMatch?.[1] && blobTreeMatch[2] && blobTreeMatch[4]) {
    const owner = safeDecodeURIComponent(blobTreeMatch[1]);
    const repo = safeDecodeURIComponent(blobTreeMatch[2]);
    const filePath = blobTreeMatch[4].replace(/\/+$/, "");
    const basename = safeDecodeURIComponent(
      filePath.split("/").filter(Boolean).at(-1) ?? "",
    );
    if (basename) {
      const compact = `${owner}/${repo}: ${basename}`;
      return {
        title: truncateVisual(compact, DEFAULT_MAX_VISUAL_UNITS),
        fullTitle: capFullTitle(cleanedFull || compact),
      };
    }
  }

  const repoRootMatch = pathname.match(/^\/([^/]+)\/([^/]+)\/?$/);
  if (
    repoRootMatch?.[1] &&
    repoRootMatch[2] &&
    !GITHUB_RESERVED_TOP_SEGMENTS.has(repoRootMatch[1].toLowerCase())
  ) {
    const owner = safeDecodeURIComponent(repoRootMatch[1]);
    const repo = safeDecodeURIComponent(repoRootMatch[2]);
    const repoSlug = `${owner}/${repo}`;
    return {
      title: truncateVisual(repoSlug, DEFAULT_MAX_VISUAL_UNITS),
      fullTitle: capFullTitle(cleanedFull || repoSlug),
    };
  }

  return null;
}

function formatGitLabTitle({
  url,
  rawTitle,
  siteName,
}: ConciseLinkTitleInput): FormattedLinkTitle | null {
  const match = url.pathname.match(GITLAB_WORK_ITEM_PATH_REGEX);
  if (!match?.[1] || !match[2] || !match[3]) {
    return null;
  }

  const projectSegments = match[1].split("/").filter(Boolean);
  const project = safeDecodeURIComponent(projectSegments.at(-1) ?? match[1]);
  const separator = match[2].toLowerCase() === "merge_requests" ? "!" : "#";
  const num = match[3];
  const prefix = `${project}${separator}${num}`;

  const cleaned = stripBrandAffixes(rawTitle, siteName);
  const subject = cleaned
    .replace(/\s*(?:\([#!]\d+\)\s*)?·\s*(?:Issues|Merge requests)\s*·.*$/i, "")
    .replace(/\s*\([#!]\d+\)$/, "")
    .trim();

  const combined = subject ? `${prefix} ${subject}` : prefix;
  return {
    title: truncateVisual(combined, DEFAULT_MAX_VISUAL_UNITS),
    fullTitle: capFullTitle(combined),
  };
}

function cleanTweetBody(body: string): string {
  let cleaned = body
    .replace(/https?:\/\/[^\s)）\]】》"'」』]+/gi, "")
    .replace(
      /(?:^|(?<=[\s(（[【/]))(?:t\.co|pic\.twitter\.com|pic\.x\.com)\/[^\s)）\]】》"'」』]+/gi,
      "",
    );

  // Clean dangling separators inside enclosures left behind after URL removal,
  // e.g. "(autoresearch / )" -> "(autoresearch)".
  cleaned = cleaned
    .replace(/([([（【「『《])\s*[/\\|·,，、\-–—:;]+\s*/gu, "$1")
    .replace(/\s*[/\\|·,，、\-–—:;]+\s*([)\]）】」』》])/gu, "$1")
    .replace(/\(\s*\)|（\s*）|\[\s*\]|【\s*】|《\s*》|「\s*」|『\s*』/gu, "");

  cleaned = collapseWhitespace(cleaned)
    .replace(/^[/\\|·\-–—:;]+\s*/, "")
    .replace(/\s*[/\\|·\-–—:;]+$/, "")
    .trim();

  return cleaned;
}

function formatXTitle({
  url,
  rawTitle,
  siteName,
}: ConciseLinkTitleInput): FormattedLinkTitle {
  const stripped = stripBrandAffixes(rawTitle, siteName);
  const isStatusUrl = X_STATUS_PATH_REGEX.test(url.pathname);

  let authorPrefix: string | null = null;
  let body = stripped;

  const handleMatch = stripped.match(/^(@[A-Za-z0-9_]{1,30}):\s+(.+)$/);
  if (handleMatch?.[1] && handleMatch[2]) {
    authorPrefix = handleMatch[1];
    body = handleMatch[2];
  } else if (isStatusUrl) {
    const namedAuthorMatch = stripped.match(/^([^:]{1,40}):\s+(.+)$/);
    if (namedAuthorMatch?.[1] && namedAuthorMatch[2]) {
      authorPrefix = namedAuthorMatch[1].replace(/\s+on\s+(?:X|Twitter)$/i, "");
      body = namedAuthorMatch[2].replace(/^["“]|["”]$/g, "").trim();
    }
  }

  const cleanedBody = cleanTweetBody(body);
  const fullClean =
    authorPrefix && cleanedBody
      ? `${authorPrefix}: ${cleanedBody}`
      : cleanedBody || authorPrefix || stripped;

  const fullTitle = capFullTitle(fullClean);

  if (visualWidth(fullClean) <= DEFAULT_MAX_VISUAL_UNITS) {
    return { title: fullClean, fullTitle };
  }

  if (cleanedBody) {
    const sentenceMatch = cleanedBody.match(/^(.+?(?:[。！？]|[.!?](?=\s|$)))/);
    if (sentenceMatch?.[1]) {
      const sentenceBody = sentenceMatch[1].replace(/[。.]$/, "").trim();
      const candidate = authorPrefix
        ? `${authorPrefix}: ${sentenceBody}`
        : sentenceBody;

      if (
        visualWidth(sentenceBody) >= MIN_FIRST_SENTENCE_UNITS &&
        visualWidth(candidate) <= DEFAULT_MAX_VISUAL_UNITS
      ) {
        return { title: candidate, fullTitle };
      }
    }
  }

  return {
    title: truncateVisual(fullClean, DEFAULT_MAX_VISUAL_UNITS),
    fullTitle,
  };
}

const SITE_TITLE_TEMPLATES: readonly SiteTemplate[] = [
  {
    name: "github",
    match: (url) => GITHUB_HOSTS.has(url.hostname.toLowerCase()),
    format: formatGitHubTitle,
  },
  {
    name: "gitlab",
    match: (url) =>
      GITLAB_HOSTS.has(url.hostname.toLowerCase()) ||
      GITLAB_WORK_ITEM_PATH_REGEX.test(url.pathname),
    format: formatGitLabTitle,
  },
  {
    name: "x",
    match: (url) => X_HOSTS.has(url.hostname.toLowerCase()),
    format: formatXTitle,
  },
];

export function formatConciseLinkTitle(
  input: ConciseLinkTitleInput,
): FormattedLinkTitle {
  const normalizedRaw = collapseWhitespace(input.rawTitle);
  if (!normalizedRaw) {
    return { title: "", fullTitle: "" };
  }

  const normalizedInput: ConciseLinkTitleInput = {
    ...input,
    rawTitle: normalizedRaw,
  };

  for (const template of SITE_TITLE_TEMPLATES) {
    if (!template.match(normalizedInput.url)) continue;
    const formatted = template.format(normalizedInput);
    if (formatted) {
      return formatted;
    }
  }

  const cleaned = stripBrandAffixes(normalizedRaw, input.siteName);
  return {
    title: truncateVisual(cleaned, DEFAULT_MAX_VISUAL_UNITS),
    fullTitle: capFullTitle(cleaned),
  };
}

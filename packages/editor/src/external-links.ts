export type ExternalLinkSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "link"; readonly text: string; readonly href: string };

export type ExternalLinkMatch = {
  readonly text: string;
  readonly href: string;
  readonly start: number;
  readonly end: number;
};

export type SafeLinkNavigation =
  | { readonly kind: "external"; readonly href: string }
  | { readonly kind: "native"; readonly href: string }
  | { readonly kind: "blocked" };

const WHITESPACE_REGEX = /\s/;
const HTTP_SCHEME_PREFIX_REGEX = /^https?:\/\//i;
const WWW_PREFIX_REGEX = /^www\./i;
const CANDIDATE_START_REGEX = /(?:https?:\/\/|www\.)/gi;
const CANDIDATE_AT_START_REGEX = /^(?:https?:\/\/|www\.)/i;
const PRECEDING_WORD_CHAR_REGEX = /[A-Za-z0-9._-]/;
const HOST_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

// Stops URLs before whitespace, inline object replacement, HTML/quote
// delimiters, CJK characters, and CJK/full-width punctuation.
const URL_STOP_CHAR_REGEX =
  /[\s\uFFFC<>"'`\u2E80-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\u3000-\u303F\uFF00-\uFFEF\u201C\u201D\u2018\u2019\u2026\u2014]/;

function isControlCharCode(code: number): boolean {
  return code <= 0x1f || code === 0x7f;
}

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (isControlCharCode(value.charCodeAt(i))) return true;
  }
  return false;
}

function isUrlStopChar(text: string, index: number): boolean {
  return (
    isControlCharCode(text.charCodeAt(index)) ||
    URL_STOP_CHAR_REGEX.test(text[index])
  );
}

const TRAILING_PUNCTUATION = new Set([".", ",", ";", ":", "!", "?"]);
const CLOSING_TO_OPENING: Record<string, string> = {
  ")": "(",
  "]": "[",
  "}": "{",
};

function isValidHostname(hostname: string, isBareWww: boolean): boolean {
  if (!hostname) return false;

  // IPv6 literals are already syntax-checked by `new URL`.
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return !isBareWww;
  }

  if (
    hostname.startsWith(".") ||
    hostname.endsWith(".") ||
    hostname.includes("..")
  ) {
    return false;
  }

  const labels = hostname.split(".");
  if (isBareWww) {
    if (labels.length < 3 || labels[0].toLowerCase() !== "www") {
      return false;
    }
    const tld = labels[labels.length - 1];
    if (/^\d+$/.test(tld)) {
      return false;
    }
  }

  return labels.every((label) => HOST_LABEL_REGEX.test(label));
}

function hasAuthorityAtSign(urlString: string): boolean {
  const schemeEnd = urlString.indexOf("://");
  if (schemeEnd === -1) return false;
  const authorityStart = schemeEnd + 3;
  const authorityEnd = urlString.slice(authorityStart).search(/[/?#\\]/);
  const authority =
    authorityEnd === -1
      ? urlString.slice(authorityStart)
      : urlString.slice(authorityStart, authorityStart + authorityEnd);
  return authority.includes("@");
}

function isSafeRelativeHref(value: string): boolean {
  if (value.startsWith("//") || value.startsWith("/\\")) return false;
  return (
    value.startsWith("/") || value.startsWith("#") || value.startsWith("?")
  );
}

function isSafeMailtoHref(value: string): boolean {
  if (!/^mailto:/i.test(value)) return false;
  if (WHITESPACE_REGEX.test(value) || hasControlChar(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "mailto:" && url.pathname.trim().length > 0;
  } catch {
    return false;
  }
}

function trimTrailingUrlPunctuation(candidate: string): string {
  let end = candidate.length;

  while (end > 0) {
    const char = candidate[end - 1];
    if (TRAILING_PUNCTUATION.has(char)) {
      end -= 1;
      continue;
    }

    const open = CLOSING_TO_OPENING[char];
    if (open) {
      let openCount = 0;
      let closeCount = 0;
      for (let i = 0; i < end; i += 1) {
        if (candidate[i] === open) openCount += 1;
        else if (candidate[i] === char) closeCount += 1;
      }
      if (closeCount > openCount) {
        end -= 1;
        continue;
      }
    }

    break;
  }

  return candidate.slice(0, end);
}

function readRawCandidateEnd(text: string, start: number): number {
  let end = start;
  while (end < text.length && !isUrlStopChar(text, end)) {
    end += 1;
  }
  return end;
}

export function normalizeExternalLinkUrl(raw: string): string | null {
  if (hasControlChar(raw)) return null;
  const value = raw.trim();
  if (!value || WHITESPACE_REGEX.test(value)) return null;

  const hasHttpScheme = HTTP_SCHEME_PREFIX_REGEX.test(value);
  const isBareWww = !hasHttpScheme && WWW_PREFIX_REGEX.test(value);
  if (!hasHttpScheme && !isBareWww) return null;

  const candidate = isBareWww ? `https://${value}` : value;
  if (hasAuthorityAtSign(candidate)) return null;

  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (!isValidHostname(url.hostname, isBareWww)) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function isAllowedEditorLinkHref(raw: string): boolean {
  if (hasControlChar(raw)) return false;
  const value = raw.trim();
  if (!value) return false;

  if (isSafeRelativeHref(value)) return true;
  if (isSafeMailtoHref(value)) return true;
  if (HTTP_SCHEME_PREFIX_REGEX.test(value)) {
    return normalizeExternalLinkUrl(value) !== null;
  }

  return false;
}

export function resolveSafeLinkNavigation(
  rawHref: string | null | undefined,
): SafeLinkNavigation {
  if (typeof rawHref !== "string" || hasControlChar(rawHref)) {
    return { kind: "blocked" };
  }

  const value = rawHref.trim();
  if (!value) return { kind: "blocked" };

  if (HTTP_SCHEME_PREFIX_REGEX.test(value)) {
    const href = normalizeExternalLinkUrl(value);
    return href ? { kind: "external", href } : { kind: "blocked" };
  }

  if (isSafeMailtoHref(value) || isSafeRelativeHref(value)) {
    return { kind: "native", href: value };
  }

  return { kind: "blocked" };
}

export function matchExternalLinkAtStart(
  src: string,
): { readonly text: string; readonly href: string } | null {
  if (!CANDIDATE_AT_START_REGEX.test(src)) return null;

  const rawEnd = readRawCandidateEnd(src, 0);
  const text = trimTrailingUrlPunctuation(src.slice(0, rawEnd));
  if (!text) return null;

  const href = normalizeExternalLinkUrl(text);
  if (!href) return null;

  return { text, href };
}

export function findExternalLinks(text: string): ExternalLinkMatch[] {
  if (!text) return [];

  const matches: ExternalLinkMatch[] = [];
  CANDIDATE_START_REGEX.lastIndex = 0;

  let match = CANDIDATE_START_REGEX.exec(text);
  while (match !== null) {
    const start = match.index;
    if (start > 0 && PRECEDING_WORD_CHAR_REGEX.test(text[start - 1])) {
      match = CANDIDATE_START_REGEX.exec(text);
      continue;
    }

    const rawEnd = readRawCandidateEnd(text, start);
    const trimmed = trimTrailingUrlPunctuation(text.slice(start, rawEnd));
    const href = trimmed ? normalizeExternalLinkUrl(trimmed) : null;

    if (href) {
      const end = start + trimmed.length;
      matches.push({ text: trimmed, href, start, end });
      CANDIDATE_START_REGEX.lastIndex = end;
    } else {
      // Skip past the whole rejected candidate so `www.` inside a credentialed
      // URL like `http://user:pass@www.example.com` is never partially matched.
      CANDIDATE_START_REGEX.lastIndex = Math.max(rawEnd, start + 1);
    }

    match = CANDIDATE_START_REGEX.exec(text);
  }

  return matches;
}

export function parseExternalLinks(text: string): ExternalLinkSegment[] {
  if (!text) return [];

  const matches = findExternalLinks(text);
  if (matches.length === 0) {
    return [{ kind: "text", text }];
  }

  const segments: ExternalLinkSegment[] = [];
  let cursor = 0;

  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({ kind: "text", text: text.slice(cursor, match.start) });
    }
    segments.push({ kind: "link", text: match.text, href: match.href });
    cursor = match.end;
  }

  if (cursor < text.length) {
    segments.push({ kind: "text", text: text.slice(cursor) });
  }

  return segments;
}

export function hasExternalLinks(text: string): boolean {
  return findExternalLinks(text).length > 0;
}

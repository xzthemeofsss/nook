import { Parser } from "htmlparser2";
import { z } from "zod";

export type ExtractedHtmlMetadata = {
  title: string | null;
  siteName: string | null;
  faviconUrl: string | null;
};

export type ProviderLinkPreview = {
  title: string | null;
  siteName: string;
  faviconUrl: string;
};

const MAX_TITLE_LENGTH = 160;
const MAX_SITE_NAME_LENGTH = 80;
const MAX_TWEET_SUMMARY_LENGTH = 100;

const X_FAVICON_URL = "https://abs.twimg.com/favicons/twitter.3.ico";
const YOUTUBE_FAVICON_URL = "https://www.youtube.com/favicon.ico";

const GENERIC_PLACEHOLDER_TITLES = new Set([
  "just a moment...",
  "just a moment",
  "attention required! | cloudflare",
  "access denied",
  "403 forbidden",
  "404 not found",
  "502 bad gateway",
  "503 service unavailable",
  "sign in",
  "log in",
]);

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

const fxTwitterPayloadSchema = z.object({
  tweet: z
    .object({
      author: z
        .object({
          name: z.string().optional(),
          screen_name: z.string().optional(),
        })
        .optional(),
      text: z.string().optional(),
      article: z
        .object({
          title: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

const twitterOEmbedPayloadSchema = z.object({
  author_name: z.string().optional(),
  html: z.string().optional(),
});

const youtubeOEmbedPayloadSchema = z.object({
  title: z.string().optional(),
  provider_name: z.string().optional(),
});

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function truncateText(value: string, maxLength: number): string {
  const chars = Array.from(value);
  if (chars.length <= maxLength) {
    return value;
  }
  return `${chars
    .slice(0, maxLength - 1)
    .join("")
    .trimEnd()}…`;
}

function isXGenericHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const normalized = host.trim().toLowerCase();
  return (
    normalized === "x.com" ||
    normalized.endsWith(".x.com") ||
    normalized === "twitter.com" ||
    normalized.endsWith(".twitter.com")
  );
}

function resolveSafeFaviconUrl(
  rawHref: string | undefined,
  baseUrl: string,
): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    if (resolved.username || resolved.password) {
      return null;
    }
    return resolved.href;
  } catch {
    return null;
  }
}

export function cleanPreviewTitle(
  raw: string | null | undefined,
  host?: string | null,
): string | null {
  if (!raw) return null;

  const collapsed = collapseWhitespace(raw);
  if (!collapsed) return null;

  const lower = collapsed.toLowerCase();
  if (GENERIC_PLACEHOLDER_TITLES.has(lower)) {
    return null;
  }

  if ((lower === "x" || lower === "twitter") && isXGenericHost(host)) {
    return null;
  }

  return truncateText(collapsed, MAX_TITLE_LENGTH);
}

export function extractHtmlMetadata(
  html: string,
  finalUrl: string,
): ExtractedHtmlMetadata {
  let host: string | null = null;
  try {
    host = new URL(finalUrl).hostname.toLowerCase();
  } catch {
    host = null;
  }

  let ogTitle: string | null = null;
  let twitterTitle: string | null = null;
  let docTitle: string | null = null;
  let ogSiteName: string | null = null;
  let iconUrl: string | null = null;
  let appleTouchIconUrl: string | null = null;

  let insideTitle = false;
  let titleBuffer = "";
  let stopParsingHead = false;
  let svgDepth = 0;

  const parser = new Parser(
    {
      onopentag(name, attribs) {
        if (stopParsingHead) return;
        const tag = name.toLowerCase();

        if (tag === "body") {
          stopParsingHead = true;
          insideTitle = false;
          return;
        }

        if (tag === "svg") {
          svgDepth += 1;
          return;
        }

        if (svgDepth > 0) return;

        if (tag === "title" && docTitle === null) {
          insideTitle = true;
          titleBuffer = "";
          return;
        }

        if (tag === "meta") {
          const content = attribs.content;
          if (!content) return;
          const prop = attribs.property?.trim().toLowerCase();
          const metaName = attribs.name?.trim().toLowerCase();

          if (
            (prop === "og:title" || metaName === "og:title") &&
            ogTitle === null
          ) {
            ogTitle = content;
          } else if (
            (prop === "twitter:title" || metaName === "twitter:title") &&
            twitterTitle === null
          ) {
            twitterTitle = content;
          } else if (
            (prop === "og:site_name" || metaName === "og:site_name") &&
            ogSiteName === null
          ) {
            ogSiteName = content;
          }
          return;
        }

        if (tag === "link") {
          const rel = attribs.rel?.trim().toLowerCase();
          if (!rel) return;

          const relTokens = rel.split(/\s+/);
          const isIcon =
            rel === "shortcut icon" ||
            relTokens.includes("icon") ||
            (relTokens.includes("shortcut") && relTokens.includes("icon"));
          const isAppleTouchIcon = relTokens.includes("apple-touch-icon");

          if (isIcon && iconUrl === null) {
            iconUrl = resolveSafeFaviconUrl(attribs.href, finalUrl);
          } else if (isAppleTouchIcon && appleTouchIconUrl === null) {
            appleTouchIconUrl = resolveSafeFaviconUrl(attribs.href, finalUrl);
          }
        }
      },
      ontext(text) {
        if (!stopParsingHead && insideTitle) {
          titleBuffer += text;
        }
      },
      onclosetag(name) {
        if (stopParsingHead) return;
        const tag = name.toLowerCase();

        if (tag === "head") {
          stopParsingHead = true;
          insideTitle = false;
          return;
        }

        if (tag === "svg" && svgDepth > 0) {
          svgDepth -= 1;
          return;
        }

        if (tag === "title" && insideTitle) {
          insideTitle = false;
          docTitle = titleBuffer;
        }
      },
    },
    { decodeEntities: true },
  );

  parser.write(html);
  parser.end();

  const title =
    cleanPreviewTitle(ogTitle, host) ??
    cleanPreviewTitle(twitterTitle, host) ??
    cleanPreviewTitle(docTitle, host);

  const cleanedSiteName = ogSiteName ? collapseWhitespace(ogSiteName) : "";
  const siteName = cleanedSiteName
    ? truncateText(cleanedSiteName, MAX_SITE_NAME_LENGTH)
    : null;

  return {
    title,
    siteName,
    faviconUrl: iconUrl ?? appleTouchIconUrl,
  };
}

export function parseXStatusUrl(
  url: URL,
): { handle: string; id: string } | null {
  const host = url.hostname.toLowerCase();
  if (!X_HOSTS.has(host)) return null;

  const match = url.pathname.match(X_STATUS_PATH_REGEX);
  if (!match?.[1] || !match[2]) return null;

  return { handle: match[1], id: match[2] };
}

export function formatFxTwitterTitle(
  payload: unknown,
): ProviderLinkPreview | null {
  const parsed = fxTwitterPayloadSchema.safeParse(payload);
  if (!parsed.success || !parsed.data.tweet) return null;

  const { tweet } = parsed.data;
  const screenName = tweet.author?.screen_name?.trim();
  const authorName = tweet.author?.name?.trim();
  const authorPrefix = screenName
    ? `@${screenName}`
    : authorName
      ? authorName
      : null;

  const articleTitle = tweet.article?.title
    ? collapseWhitespace(tweet.article.title)
    : "";
  if (articleTitle) {
    const formatted = authorPrefix
      ? `${authorPrefix}: ${articleTitle}`
      : articleTitle;
    return {
      title: cleanPreviewTitle(formatted, "x.com"),
      siteName: "X",
      faviconUrl: X_FAVICON_URL,
    };
  }

  const rawText = tweet.text ?? "";
  const firstParagraph = rawText
    .split(/\r?\n+/)
    .map((line) => collapseWhitespace(line))
    .find(Boolean);
  const fullText = collapseWhitespace(rawText);
  const tweetText =
    firstParagraph && firstParagraph.length >= 20 ? firstParagraph : fullText;
  if (tweetText) {
    const summary = truncateText(tweetText, MAX_TWEET_SUMMARY_LENGTH);
    const formatted = authorPrefix ? `${authorPrefix}: ${summary}` : summary;
    return {
      title: cleanPreviewTitle(formatted, "x.com"),
      siteName: "X",
      faviconUrl: X_FAVICON_URL,
    };
  }

  return {
    title: null,
    siteName: "X",
    faviconUrl: X_FAVICON_URL,
  };
}

function extractParagraphTextFromHtml(html: string): string {
  let inParagraph = false;
  let paragraphText = "";
  let fallbackText = "";

  const parser = new Parser(
    {
      onopentag(name) {
        if (name.toLowerCase() === "p" && !paragraphText) {
          inParagraph = true;
        }
      },
      ontext(text) {
        fallbackText += text;
        if (inParagraph) {
          paragraphText += text;
        }
      },
      onclosetag(name) {
        if (name.toLowerCase() === "p" && inParagraph) {
          inParagraph = false;
        }
      },
    },
    { decodeEntities: true },
  );

  parser.write(html);
  parser.end();

  return collapseWhitespace(paragraphText || fallbackText);
}

export function formatTwitterOEmbedTitle(
  payload: unknown,
): ProviderLinkPreview | null {
  const parsed = twitterOEmbedPayloadSchema.safeParse(payload);
  if (!parsed.success) return null;

  const authorName = parsed.data.author_name?.trim() || null;
  const snippet = parsed.data.html
    ? extractParagraphTextFromHtml(parsed.data.html)
    : "";

  if (!snippet && !authorName) return null;

  const summary = snippet
    ? truncateText(snippet, MAX_TWEET_SUMMARY_LENGTH)
    : "";
  const formatted =
    authorName && summary ? `${authorName}: ${summary}` : summary || authorName;

  return {
    title: cleanPreviewTitle(formatted, "x.com"),
    siteName: "X",
    faviconUrl: X_FAVICON_URL,
  };
}

export function isYouTubeHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === "youtu.be" ||
    normalized === "www.youtu.be" ||
    normalized === "youtube.com" ||
    normalized.endsWith(".youtube.com")
  );
}

export function formatYouTubeOEmbedTitle(
  payload: unknown,
): ProviderLinkPreview | null {
  const parsed = youtubeOEmbedPayloadSchema.safeParse(payload);
  if (!parsed.success || !parsed.data.title) return null;

  const title = cleanPreviewTitle(parsed.data.title, "youtube.com");
  const provider = parsed.data.provider_name
    ? collapseWhitespace(parsed.data.provider_name)
    : "";

  return {
    title,
    siteName: provider || "YouTube",
    faviconUrl: YOUTUBE_FAVICON_URL,
  };
}

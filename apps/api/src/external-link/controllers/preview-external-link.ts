import type { FetchLike } from "@kaneo/importers";
import { HTTPException } from "hono/http-exception";
import { destinationFetch } from "../../import/destination-fetch";
import { assertPublicDestination } from "../../utils/assert-public-destination";
import { withoutOutboundTelemetry } from "../../utils/sensitive-outbound";
import {
  extractHtmlMetadata,
  formatFxTwitterTitle,
  formatTwitterOEmbedTitle,
  formatYouTubeOEmbedTitle,
  isYouTubeHost,
  parseXStatusUrl,
  type ProviderLinkPreview,
} from "../extract-html-metadata";
import { formatConciseLinkTitle } from "../format-link-title";

export type ExternalLinkPreview = {
  url: string;
  title: string | null;
  fullTitle: string | null;
  siteName: string | null;
  host: string | null;
  faviconUrl: string | null;
};

export type PreviewExternalLinkOptions = {
  fetcher?: FetchLike;
  assertDestination?: (url: string, label: string) => Promise<void>;
  timeoutMs?: number;
};

type CacheEntry = {
  value: ExternalLinkPreview;
  expiresAt: number;
};

const MAX_CACHE_ENTRIES = 1000;
const RESOLVED_TTL_MS = 6 * 60 * 60 * 1000;
const UNRESOLVED_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 5000;
const MAX_REDIRECT_HOPS = 3;
const MAX_BODY_BYTES = 64 * 1024;
const DESTINATION_LABEL = "External link preview";

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const HTML_REQUEST_HEADERS = {
  Accept: "text/html,application/xhtml+xml;q=0.9",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
  "User-Agent": "Mozilla/5.0 (compatible; NookLinkPreview/1.0)",
};

const JSON_REQUEST_HEADERS = {
  Accept: "application/json",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
  "User-Agent": "Mozilla/5.0 (compatible; NookLinkPreview/1.0)",
};

const previewCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<ExternalLinkPreview>>();

export function clearExternalLinkPreviewCache(): void {
  previewCache.clear();
  inFlightRequests.clear();
}

function parseAndValidateInputUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new HTTPException(400, { message: "Invalid external link URL" });
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new HTTPException(400, {
      message: "External link preview only supports http and https URLs",
    });
  }

  if (parsed.username || parsed.password || !parsed.hostname) {
    throw new HTTPException(400, { message: "Invalid external link URL" });
  }

  parsed.hash = "";
  return parsed;
}

function getCachedPreview(key: string): ExternalLinkPreview | null {
  const entry = previewCache.get(key);
  if (!entry) return null;

  if (Date.now() >= entry.expiresAt) {
    previewCache.delete(key);
    return null;
  }

  previewCache.delete(key);
  previewCache.set(key, entry);
  return entry.value;
}

function setCachedPreview(key: string, value: ExternalLinkPreview): void {
  const ttl = value.title ? RESOLVED_TTL_MS : UNRESOLVED_TTL_MS;
  if (previewCache.has(key)) {
    previewCache.delete(key);
  } else if (previewCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) {
      previewCache.delete(oldestKey);
    }
  }

  previewCache.set(key, {
    value,
    expiresAt: Date.now() + ttl,
  });
}

function extractCharset(contentType: string | null): string {
  if (!contentType) return "utf-8";
  const match = contentType.match(/charset\s*=\s*["']?([^;"'\s]+)/i);
  return match?.[1]?.trim() || "utf-8";
}

function createTextDecoder(charset: string): TextDecoder {
  try {
    return new TextDecoder(charset);
  } catch {
    return new TextDecoder("utf-8");
  }
}

async function readBoundedText(
  response: Response,
  options: { stopAtHeadEnd: boolean },
): Promise<string> {
  const decoder = createTextDecoder(
    extractCharset(response.headers.get("content-type")),
  );

  if (!response.body) {
    const buffer = await response.arrayBuffer();
    return decoder.decode(new Uint8Array(buffer).subarray(0, MAX_BODY_BYTES));
  }

  const reader = response.body.getReader();
  let totalBytes = 0;
  let text = "";

  try {
    while (totalBytes < MAX_BODY_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const remaining = MAX_BODY_BYTES - totalBytes;
      const chunk =
        value.byteLength > remaining ? value.subarray(0, remaining) : value;
      totalBytes += chunk.byteLength;
      text += decoder.decode(chunk, { stream: true });

      if (options.stopAtHeadEnd && /<\/head>/i.test(text)) {
        await reader.cancel().catch(() => {});
        break;
      }
    }

    if (totalBytes >= MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
    }
  } finally {
    reader.releaseLock();
  }

  text += decoder.decode();
  return text;
}

async function safeFetch(
  initialUrl: string,
  headers: Record<string, string>,
  options: Required<PreviewExternalLinkOptions>,
): Promise<{ response: Response; finalUrl: string } | null> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    let parsedCurrent: URL;
    try {
      parsedCurrent = new URL(currentUrl);
    } catch {
      return null;
    }

    if (
      (parsedCurrent.protocol !== "http:" &&
        parsedCurrent.protocol !== "https:") ||
      parsedCurrent.username ||
      parsedCurrent.password
    ) {
      return null;
    }

    try {
      await options.assertDestination(currentUrl, DESTINATION_LABEL);
    } catch {
      return null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    let response: Response;
    try {
      response = await withoutOutboundTelemetry(() =>
        options.fetcher(currentUrl, {
          method: "GET",
          headers,
          redirect: "manual",
          signal: controller.signal,
        }),
      );
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => {});
      if (!location || hop === MAX_REDIRECT_HOPS) {
        return null;
      }

      try {
        currentUrl = new URL(location, currentUrl).href;
      } catch {
        return null;
      }
      continue;
    }

    return { response, finalUrl: currentUrl };
  }

  return null;
}

async function fetchJsonProvider(
  endpointUrl: string,
  formatter: (payload: unknown) => ProviderLinkPreview | null,
  options: Required<PreviewExternalLinkOptions>,
): Promise<ProviderLinkPreview | null> {
  const fetched = await safeFetch(endpointUrl, JSON_REQUEST_HEADERS, options);
  if (!fetched) return null;

  const { response } = fetched;
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return null;
  }

  try {
    const raw = await readBoundedText(response, { stopAtHeadEnd: false });
    const payload: unknown = JSON.parse(raw);
    return formatter(payload);
  } catch {
    return null;
  }
}

async function fetchHtmlPreview(
  targetUrl: string,
  options: Required<PreviewExternalLinkOptions>,
): Promise<{
  title: string | null;
  siteName: string | null;
  faviconUrl: string | null;
  finalUrl: string;
} | null> {
  const fetched = await safeFetch(targetUrl, HTML_REQUEST_HEADERS, options);
  if (!fetched) return null;

  const { response, finalUrl } = fetched;
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return null;
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (
    contentType &&
    !contentType.includes("text/html") &&
    !contentType.includes("application/xhtml+xml")
  ) {
    await response.body?.cancel().catch(() => {});
    return null;
  }

  try {
    const html = await readBoundedText(response, { stopAtHeadEnd: true });
    return {
      ...extractHtmlMetadata(html, finalUrl),
      finalUrl,
    };
  } catch {
    return null;
  }
}

async function resolveExternalLinkPreview(
  parsedUrl: URL,
  options: Required<PreviewExternalLinkOptions>,
): Promise<ExternalLinkPreview> {
  const normalizedUrl = parsedUrl.href;
  const host = parsedUrl.hostname.toLowerCase();
  const emptyResult: ExternalLinkPreview = {
    url: normalizedUrl,
    title: null,
    fullTitle: null,
    siteName: null,
    host,
    faviconUrl: null,
  };

  type PreviewStrategy = () => Promise<{
    title: string | null;
    siteName: string | null;
    faviconUrl: string | null;
    finalUrl?: string;
  } | null>;

  const strategies: PreviewStrategy[] = [];

  const xStatus = parseXStatusUrl(parsedUrl);
  if (xStatus) {
    const canonicalStatusUrl = `https://x.com/${xStatus.handle}/status/${xStatus.id}`;
    strategies.push(
      () =>
        fetchJsonProvider(
          `https://api.fxtwitter.com/${xStatus.handle}/status/${xStatus.id}`,
          formatFxTwitterTitle,
          options,
        ),
      () =>
        fetchJsonProvider(
          `https://publish.twitter.com/oembed?url=${encodeURIComponent(canonicalStatusUrl)}&omit_script=true`,
          formatTwitterOEmbedTitle,
          options,
        ),
    );
  } else if (isYouTubeHost(host)) {
    strategies.push(() =>
      fetchJsonProvider(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(normalizedUrl)}&format=json`,
        formatYouTubeOEmbedTitle,
        options,
      ),
    );
  }

  strategies.push(() => fetchHtmlPreview(normalizedUrl, options));

  for (const runStrategy of strategies) {
    const result = await runStrategy();
    if (result?.title) {
      let formatUrl = parsedUrl;
      if (result.finalUrl) {
        try {
          formatUrl = new URL(result.finalUrl);
        } catch {
          formatUrl = parsedUrl;
        }
      }

      const formatted = formatConciseLinkTitle({
        url: formatUrl,
        rawTitle: result.title,
        siteName: result.siteName,
      });

      if (formatted.title) {
        return {
          url: normalizedUrl,
          title: formatted.title,
          fullTitle: formatted.fullTitle || formatted.title,
          siteName: result.siteName,
          host,
          faviconUrl: result.faviconUrl,
        };
      }
    }
  }

  return emptyResult;
}

export default async function previewExternalLink(
  rawUrl: string,
  options?: PreviewExternalLinkOptions,
): Promise<ExternalLinkPreview> {
  const parsedUrl = parseAndValidateInputUrl(rawUrl);
  const cacheKey = parsedUrl.href;

  const cached = getCachedPreview(cacheKey);
  if (cached) {
    return cached;
  }

  const existingInFlight = inFlightRequests.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const resolvedOptions: Required<PreviewExternalLinkOptions> = {
    fetcher: options?.fetcher ?? destinationFetch,
    assertDestination: options?.assertDestination ?? assertPublicDestination,
    timeoutMs: options?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  };

  const requestPromise = resolveExternalLinkPreview(parsedUrl, resolvedOptions)
    .then((result) => {
      setCachedPreview(cacheKey, result);
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

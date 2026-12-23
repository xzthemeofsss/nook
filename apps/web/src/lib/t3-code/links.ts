import type {
  T3CodeLaunchTarget,
  T3CodeLinkCandidate,
  T3CodeLinkedThread,
  T3CodeLinkOptions,
  T3CodeRepositorySource,
  T3CodeTaskContext,
  T3CodeThreadRef,
  T3CodeThreadResolver,
} from "./types";

export const T3_CODE_DEFAULT_SCHEME = "t3code";
export const T3_CODE_WEB_ORIGIN = "https://app.t3.codes";
// Matches T3 Code's promptLinks parser limit (8,000 raw characters).
export const T3_CODE_MAX_PROMPT_LENGTH = 8000;
export const T3_CODE_PROMPT_BUDGET = 7200;

const T3_CODE_SCHEME_RE = /^t3code(?:-[a-z]+)?$/i;
const T3_CODE_PROTOCOL_RE = /^t3code(?:-[a-z]+)?:$/i;
const THREAD_PATH_RE = /^\/([^/]+)\/([^/]+)\/?$/;
const SAFE_REPO_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

function normalizeScheme(scheme?: string): string {
  const trimmed = scheme?.trim().replace(/:$/, "");
  if (trimmed && T3_CODE_SCHEME_RE.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return T3_CODE_DEFAULT_SCHEME;
}

function normalizeWebOrigin(webOrigin?: string): string {
  if (!webOrigin) return T3_CODE_WEB_ORIGIN;
  try {
    const parsed = new URL(webOrigin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    return T3_CODE_WEB_ORIGIN;
  }
  return T3_CODE_WEB_ORIGIN;
}

function safeDecodeSegment(value: string): string | null {
  try {
    const decoded = decodeURIComponent(value).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

function parseNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isValidThreadRef(
  ref: T3CodeThreadRef | null | undefined,
): ref is T3CodeThreadRef {
  return (
    Boolean(ref) &&
    parseNonEmptyString(ref?.environmentId) !== null &&
    parseNonEmptyString(ref?.threadId) !== null
  );
}

export function parseT3CodeThreadUrl(
  rawUrl: string,
  webOrigin = T3_CODE_WEB_ORIGIN,
): T3CodeThreadRef | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  let match: RegExpExecArray | null = null;
  if (T3_CODE_PROTOCOL_RE.test(parsed.protocol)) {
    if (parsed.host.toLowerCase() === "threads") {
      match = THREAD_PATH_RE.exec(parsed.pathname);
    }
  } else if (parsed.origin === normalizeWebOrigin(webOrigin)) {
    if (parsed.pathname.startsWith("/threads/")) {
      match = THREAD_PATH_RE.exec(parsed.pathname.slice("/threads".length));
    }
  }

  if (!match?.[1] || !match[2]) return null;
  const environmentId = safeDecodeSegment(match[1]);
  const threadId = safeDecodeSegment(match[2]);
  if (!environmentId || !threadId) return null;

  return { environmentId, threadId };
}

export function isT3CodeLink(
  rawUrl: string,
  webOrigin = T3_CODE_WEB_ORIGIN,
): boolean {
  if (parseT3CodeThreadUrl(rawUrl, webOrigin) !== null) return true;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (T3_CODE_PROTOCOL_RE.test(parsed.protocol)) {
    return (
      parsed.host.toLowerCase() === "new" &&
      (parsed.pathname === "" || parsed.pathname === "/")
    );
  }
  return (
    parsed.origin === normalizeWebOrigin(webOrigin) &&
    (parsed.pathname === "/new" || parsed.pathname === "/new/")
  );
}

export function buildT3CodeThreadUrls(
  ref: T3CodeThreadRef,
  options?: T3CodeLinkOptions & { prompt?: string },
): { desktopUrl: string; webUrl: string } {
  const scheme = normalizeScheme(options?.scheme);
  const webOrigin = normalizeWebOrigin(options?.webOrigin);
  const envSegment = encodeURIComponent(ref.environmentId.trim());
  const threadSegment = encodeURIComponent(ref.threadId.trim());

  const params = new URLSearchParams();
  const prompt = options?.prompt?.trim();
  if (prompt) {
    params.set("prompt", prompt.slice(0, T3_CODE_MAX_PROMPT_LENGTH));
  }
  const search = params.toString();
  const suffix = search ? `?${search}` : "";

  return {
    desktopUrl: `${scheme}://threads/${envSegment}/${threadSegment}${suffix}`,
    webUrl: `${webOrigin}/threads/${envSegment}/${threadSegment}${suffix}`,
  };
}

export function buildT3CodeNewUrls(
  input: {
    prompt: string;
    repository?: string | null;
  } & T3CodeLinkOptions,
): { desktopUrl: string; webUrl: string } {
  const scheme = normalizeScheme(input.scheme);
  const webOrigin = normalizeWebOrigin(input.webOrigin);
  const params = new URLSearchParams();
  params.set("prompt", input.prompt.trim().slice(0, T3_CODE_MAX_PROMPT_LENGTH));

  const repo = input.repository?.trim();
  if (repo) {
    params.set("repo", repo);
  }

  const query = params.toString();
  return {
    desktopUrl: `${scheme}://new?${query}`,
    webUrl: `${webOrigin}/new?${query}`,
  };
}

function readThreadRefFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
): T3CodeThreadRef | null {
  if (!metadata) return null;
  const environmentId =
    parseNonEmptyString(metadata.environmentId) ??
    parseNonEmptyString(metadata.t3EnvironmentId);
  const threadId =
    parseNonEmptyString(metadata.threadId) ??
    parseNonEmptyString(metadata.t3ThreadId);
  if (!environmentId || !threadId) return null;
  return { environmentId, threadId };
}

function isT3CodeIntegrationLink(link: T3CodeLinkCandidate): boolean {
  if (link.integration?.type === "t3code") return true;
  if (
    link.resourceType === "t3_thread" ||
    link.resourceType === "t3code_thread"
  ) {
    return true;
  }
  return link.metadata?.createdFrom === "t3code";
}

export function findLinkedT3CodeThread(
  context: Pick<T3CodeTaskContext, "externalLinks" | "linkedThread">,
  options?: T3CodeLinkOptions,
): T3CodeLinkedThread | null {
  if (isValidThreadRef(context.linkedThread)) {
    const ref: T3CodeThreadRef = {
      environmentId: context.linkedThread.environmentId.trim(),
      threadId: context.linkedThread.threadId.trim(),
    };
    const urls = buildT3CodeThreadUrls(ref, options);
    return {
      ...ref,
      ...urls,
      source: "explicit",
    };
  }

  const links = context.externalLinks ?? [];
  for (const link of links) {
    if (!isT3CodeIntegrationLink(link)) continue;
    const ref =
      parseT3CodeThreadUrl(link.url, options?.webOrigin) ??
      readThreadRefFromMetadata(link.metadata);
    if (!ref) continue;
    const urls = buildT3CodeThreadUrls(ref, options);
    return {
      ...ref,
      ...urls,
      source: "integration",
      label: link.title ?? null,
      originalUrl: link.url,
    };
  }

  for (const link of links) {
    const ref = parseT3CodeThreadUrl(link.url, options?.webOrigin);
    if (!ref) continue;
    const urls = buildT3CodeThreadUrls(ref, options);
    return {
      ...ref,
      ...urls,
      source: "external-link",
      label: link.title ?? null,
      originalUrl: link.url,
    };
  }

  return null;
}

function isSafeRepoSegment(segment: string): boolean {
  return (
    segment.length > 0 &&
    SAFE_REPO_SEGMENT_RE.test(segment) &&
    !/^\.+$/.test(segment)
  );
}

export function resolveT3CodeRepository(
  source?: T3CodeRepositorySource | null,
): string | undefined {
  const ghOwner = source?.github?.repositoryOwner?.trim();
  const ghRepo = source?.github?.repositoryName?.trim();
  if (
    ghOwner &&
    ghRepo &&
    isSafeRepoSegment(ghOwner) &&
    isSafeRepoSegment(ghRepo)
  ) {
    return `${ghOwner}/${ghRepo}`;
  }

  if (source?.gitlab) {
    const rawBase = source.gitlab.baseUrl?.trim() || "https://gitlab.com";
    try {
      const parsedBase = new URL(rawBase);
      if (parsedBase.hostname.toLowerCase() === "gitlab.com") {
        const rawPath =
          source.gitlab.projectPath?.trim() ||
          (source.gitlab.repositoryOwner && source.gitlab.repositoryName
            ? `${source.gitlab.repositoryOwner.trim()}/${source.gitlab.repositoryName.trim()}`
            : "");
        const segments = rawPath.replace(/^\/+|\/+$/g, "").split("/");
        if (segments.length >= 2 && segments.every(isSafeRepoSegment)) {
          return `https://gitlab.com/${segments.join("/")}`;
        }
      }
    } catch {
      return undefined;
    }
  }

  return undefined;
}

function truncateToLength(text: string, maxLength: number): string {
  if (maxLength <= 0) return "";
  if (text.length <= maxLength) return text;
  if (maxLength <= 1) return text.slice(0, maxLength);
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export function buildT3CodePrompt(
  context: Pick<
    T3CodeTaskContext,
    "ticketId" | "title" | "description" | "taskUrl" | "projectName"
  >,
  maxLength = T3_CODE_PROMPT_BUDGET,
): string {
  const budget = Math.min(maxLength, T3_CODE_MAX_PROMPT_LENGTH);
  const ticketId = context.ticketId?.trim();
  const title = context.title.trim();
  const projectName = context.projectName?.trim();
  const taskUrl = context.taskUrl.trim();
  const description = context.description?.trim() ?? "";

  const headerLines = [
    ticketId ? `Task: ${ticketId} - ${title}` : `Task: ${title}`,
    projectName ? `Project: ${projectName}` : null,
    taskUrl ? `Link: ${taskUrl}` : null,
  ].filter((line): line is string => Boolean(line));

  const header = headerLines.join("\n");
  if (!description) {
    return truncateToLength(header, budget);
  }

  const separator = "\n\nDescription:\n";
  const remaining = budget - header.length - separator.length;
  if (remaining <= 20) {
    return truncateToLength(header, budget);
  }

  return `${header}${separator}${truncateToLength(description, remaining)}`;
}

export function buildNewT3CodeLaunchTarget(
  context: T3CodeTaskContext,
  options?: T3CodeLinkOptions,
): Extract<T3CodeLaunchTarget, { kind: "new" }> {
  const prompt = buildT3CodePrompt(context);
  const repository = context.repository?.trim() || undefined;
  const urls = buildT3CodeNewUrls({
    prompt,
    repository,
    scheme: options?.scheme,
    webOrigin: options?.webOrigin,
  });

  return {
    kind: "new",
    prompt,
    ...(repository ? { repository } : {}),
    ...urls,
  };
}

export function resolveT3CodeLaunchTarget(
  context: T3CodeTaskContext,
  options?: T3CodeLinkOptions & {
    resolveLinkedThread?: T3CodeThreadResolver;
  },
): T3CodeLaunchTarget {
  const linkedThread =
    options?.resolveLinkedThread?.(context) ??
    findLinkedT3CodeThread(context, options);
  const prompt = buildT3CodePrompt(context);

  if (linkedThread) {
    return {
      kind: "thread",
      thread: linkedThread,
      desktopUrl: linkedThread.desktopUrl,
      webUrl: linkedThread.webUrl,
      prompt,
    };
  }

  return buildNewT3CodeLaunchTarget(context, options);
}

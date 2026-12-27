import { type AgentKind, normalizeAgentKind } from "@kaneo/permissions";
import type { T3CodeLinkCandidate } from "@/lib/t3-code";

const ALLOWED_SESSION_PROTOCOLS = new Set([
  "https:",
  "http:",
  "com.earendil.pi-roam:",
  "codex:",
  "alma:",
]);

export type BoundAgentSessionLink = {
  kind: Exclude<AgentKind, "t3">;
  url: string;
  title: string | null;
};

function isAllowedSessionUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return ALLOWED_SESSION_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

function detectNonT3LinkKind(
  link: T3CodeLinkCandidate,
): Exclude<AgentKind, "t3"> | null {
  const metadataKind = normalizeAgentKind(
    typeof link.metadata?.agentKind === "string"
      ? link.metadata.agentKind
      : null,
  );
  if (metadataKind && metadataKind !== "t3") return metadataKind;

  const resourceType = link.resourceType?.trim().toLowerCase() ?? "";
  if (resourceType === "alma_session" || resourceType === "alma_thread") {
    return "alma";
  }
  if (resourceType === "codex_session" || resourceType === "codex_thread") {
    return "codex";
  }
  if (resourceType === "pi_session" || resourceType === "pi_thread") {
    return "pi";
  }

  try {
    const protocol = new URL(link.url.trim()).protocol.toLowerCase();
    if (protocol === "com.earendil.pi-roam:") return "pi";
    if (protocol === "codex:") return "codex";
    if (protocol === "alma:") return "alma";
  } catch {
    return null;
  }

  return null;
}

export function findBoundAgentSessionLink(
  externalLinks: readonly T3CodeLinkCandidate[] | null | undefined,
  preferredKind?: Exclude<AgentKind, "t3"> | null,
): BoundAgentSessionLink | null {
  if (!externalLinks || externalLinks.length === 0) return null;

  let firstMatch: BoundAgentSessionLink | null = null;
  for (const link of externalLinks) {
    if (!isAllowedSessionUrl(link.url)) continue;
    const detected = detectNonT3LinkKind(link);
    if (!detected) continue;
    const candidate: BoundAgentSessionLink = {
      kind: detected,
      url: link.url.trim(),
      title: link.title ?? null,
    };
    if (preferredKind && detected === preferredKind) {
      return candidate;
    }
    if (!firstMatch) {
      firstMatch = candidate;
    }
  }

  return firstMatch;
}

export function resolveTaskEntryAgentKind({
  assigneeAgentKind,
  hasBoundT3Thread,
  boundExternalSession,
}: {
  assigneeAgentKind?: AgentKind | null;
  hasBoundT3Thread: boolean;
  boundExternalSession?: BoundAgentSessionLink | null;
}): AgentKind {
  if (hasBoundT3Thread) return "t3";
  if (boundExternalSession) return boundExternalSession.kind;
  return normalizeAgentKind(assigneeAgentKind) ?? "t3";
}

function escapePosixSingleQuoted(value: string): string {
  return `'${value.replace(/'/g, "'\"'\"'")}'`;
}

export function buildAgentCliCommand(
  kind: "codex" | "pi",
  prompt: string,
): string {
  return `${kind} ${escapePosixSingleQuoted(prompt.trim())}`;
}

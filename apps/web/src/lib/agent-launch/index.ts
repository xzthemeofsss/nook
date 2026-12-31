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
  id?: string;
  kind: Exclude<AgentKind, "t3">;
  url: string;
  title: string | null;
  metadata?: Record<string, unknown> | null;
};

type AgentLinkCandidateWithId = T3CodeLinkCandidate & { id?: string };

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

export function findAllBoundAgentSessionLinks(
  externalLinks: readonly AgentLinkCandidateWithId[] | null | undefined,
): BoundAgentSessionLink[] {
  if (!externalLinks || externalLinks.length === 0) return [];

  const results: BoundAgentSessionLink[] = [];
  for (const link of externalLinks) {
    if (!isAllowedSessionUrl(link.url)) continue;
    const detected = detectNonT3LinkKind(link);
    if (!detected) continue;
    results.push({
      id: link.id,
      kind: detected,
      url: link.url.trim(),
      title: link.title ?? null,
      metadata: link.metadata ?? null,
    });
  }
  return results;
}

export function findBoundAgentSessionLink(
  externalLinks: readonly AgentLinkCandidateWithId[] | null | undefined,
  preferredKind?: Exclude<AgentKind, "t3"> | null,
): BoundAgentSessionLink | null {
  const all = findAllBoundAgentSessionLinks(externalLinks);
  if (all.length === 0) return null;

  if (preferredKind) {
    const preferred = all.find((item) => item.kind === preferredKind);
    if (preferred) {
      return {
        kind: preferred.kind,
        url: preferred.url,
        title: preferred.title,
      };
    }
  }

  const first = all[0];
  return first
    ? { kind: first.kind, url: first.url, title: first.title }
    : null;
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

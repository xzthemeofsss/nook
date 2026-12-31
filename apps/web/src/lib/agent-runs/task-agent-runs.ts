import type { AgentKind } from "@kaneo/permissions";
import type {
  T3CodeTaskLink,
  T3ThreadStatus,
} from "@/fetchers/t3-code-integration/types";
import { findAllBoundAgentSessionLinks } from "@/lib/agent-launch";
import type { ExternalLink } from "@/types/external-link";

export type TaskAgentRunRecord = {
  id: string;
  agentKind: AgentKind;
  source: "t3-code" | "external-link";
  title: string;
  url: string;
  agentName: string | null;
  machineName: string | null;
  model: string | null;
  status: T3ThreadStatus | null;
  statusSummary: string | null;
  updatedAt: string | null;
  t3Link?: T3CodeTaskLink;
  externalLinkId?: string;
};

function readStringMeta(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string | null {
  const value = metadata?.[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function collectTaskAgentRuns({
  t3Links = [],
  externalLinks = [],
}: {
  t3Links?: readonly T3CodeTaskLink[];
  externalLinks?: readonly ExternalLink[];
}): TaskAgentRunRecord[] {
  const records: TaskAgentRunRecord[] = [];
  const seenUrls = new Set<string>();

  for (const link of t3Links) {
    seenUrls.add(link.t3ThreadUrl.trim());
    records.push({
      id: `t3:${link.id}`,
      agentKind: "t3",
      source: "t3-code",
      title: link.t3ThreadTitle || link.t3ThreadId,
      url: link.t3ThreadUrl,
      agentName: link.nookAgentName,
      machineName: link.machineName ?? null,
      model: link.model ?? link.providerInstanceId,
      status: link.t3Status,
      statusSummary: link.statusSummary,
      updatedAt: link.updatedAt,
      t3Link: link,
    });
  }

  for (const session of findAllBoundAgentSessionLinks(externalLinks)) {
    if (seenUrls.has(session.url)) continue;
    seenUrls.add(session.url);
    records.push({
      id: `ext:${session.id ?? session.url}`,
      agentKind: session.kind,
      source: "external-link",
      title: session.title || session.url,
      url: session.url,
      agentName: readStringMeta(session.metadata, "agentName"),
      machineName: readStringMeta(session.metadata, "machineName"),
      model: readStringMeta(session.metadata, "model"),
      status: null,
      statusSummary: readStringMeta(session.metadata, "statusSummary"),
      updatedAt: null,
      externalLinkId: session.id,
    });
  }

  return records;
}

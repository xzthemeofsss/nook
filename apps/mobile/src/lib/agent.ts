import type { AgentKind, WorkspaceMember } from "./api/types";

export const AGENT_KINDS: readonly AgentKind[] = [
  "t3",
  "alma",
  "codex",
  "pi",
] as const;

const AGENT_KIND_SET: ReadonlySet<string> = new Set(AGENT_KINDS);

export const AGENT_KIND_LABELS: Record<AgentKind, string> = {
  t3: "T3 Code",
  alma: "Alma",
  codex: "Codex",
  pi: "Pi",
};

export function normalizeAgentKind(
  value: string | null | undefined,
): AgentKind | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return AGENT_KIND_SET.has(normalized) ? (normalized as AgentKind) : null;
}

export function isAgentRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return role
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .includes("agent");
}

export function isAgentMember(
  member: Pick<WorkspaceMember, "role" | "agentKind"> | null | undefined,
): boolean {
  if (!member) return false;
  return (
    isAgentRole(member.role) || normalizeAgentKind(member.agentKind) !== null
  );
}

export function agentKindLabel(
  kind: AgentKind | string | null | undefined,
): string | null {
  const normalized = normalizeAgentKind(kind);
  return normalized ? AGENT_KIND_LABELS[normalized] : null;
}

export function normalizeExecutionMachine(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 64) : null;
}

/**
 * Subtitle for member pickers: agents show their role/kind instead of internal synthetic emails.
 */
export function memberPickerHint(
  member: Pick<WorkspaceMember, "role" | "agentKind" | "email">,
  agentRoleLabel: string,
): string | null {
  if (isAgentMember(member)) {
    const kind = agentKindLabel(member.agentKind);
    return kind ? `${agentRoleLabel} · ${kind}` : agentRoleLabel;
  }
  return member.email || null;
}

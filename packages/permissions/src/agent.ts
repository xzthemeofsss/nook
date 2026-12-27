export const AGENT_KINDS = ["t3", "alma", "codex", "pi"] as const;

export type AgentKind = (typeof AGENT_KINDS)[number];

export const MAX_EXECUTION_MACHINE_LENGTH = 64;

const AGENT_KIND_SET: ReadonlySet<string> = new Set(AGENT_KINDS);

export function isAgentKind(value: unknown): value is AgentKind {
  return typeof value === "string" && AGENT_KIND_SET.has(value);
}

export function normalizeAgentKind(
  value: string | null | undefined,
): AgentKind | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return isAgentKind(normalized) ? normalized : null;
}

export function normalizeExecutionMachine(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_EXECUTION_MACHINE_LENGTH);
}

export function getMachineBadgeText(
  machineName: string | null | undefined,
): string | null {
  const normalized = normalizeExecutionMachine(machineName);
  if (!normalized) return null;
  const match = /[A-Za-z0-9]/.exec(normalized);
  if (match?.[0]) {
    return match[0].toUpperCase();
  }
  const first = Array.from(normalized)[0];
  return first ? first.toUpperCase() : null;
}

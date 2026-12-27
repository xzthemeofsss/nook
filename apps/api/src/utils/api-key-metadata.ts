import { normalizeExecutionMachine } from "@kaneo/permissions";

export function parseApiKeyMetadata(
  raw: string | null | undefined,
): Record<string, unknown> | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractApiKeyMachineName(
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  if (!metadata) return null;
  const raw = metadata.machineName;
  return typeof raw === "string" ? normalizeExecutionMachine(raw) : null;
}

export function serializeApiKeyMachineMetadata(
  machineName: string | null | undefined,
): string | null {
  const normalized = normalizeExecutionMachine(machineName);
  return normalized ? JSON.stringify({ machineName: normalized }) : null;
}

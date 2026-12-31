import type {
  T3CodeTaskLink,
  T3ThreadStatus,
  TaskT3CodeLinkSummary,
} from "./api/types";

export const T3_THREAD_STATUSES: readonly T3ThreadStatus[] = [
  "idle",
  "preparing",
  "queued",
  "starting",
  "running",
  "waiting",
  "completed",
  "settled",
  "interrupted",
  "failed",
  "cancelled",
  "rolled_back",
] as const;

export const QUICK_T3_STATUSES: readonly T3ThreadStatus[] = [
  "running",
  "waiting",
  "completed",
  "settled",
  "failed",
  "cancelled",
] as const;

export type T3StatusTone =
  | "neutral"
  | "info"
  | "warning"
  | "success"
  | "danger";

export type T3StatusMeta = {
  tone: T3StatusTone;
  priority: number;
};

/**
 * Semantic presentation and sort priority for each T3 thread status.
 * Active states sort ahead of terminal states when summarizing multiple links on a card.
 */
export const T3_STATUS_META: Record<T3ThreadStatus, T3StatusMeta> = {
  running: { tone: "info", priority: 6 },
  starting: { tone: "info", priority: 5 },
  waiting: { tone: "warning", priority: 4 },
  preparing: { tone: "info", priority: 3 },
  queued: { tone: "info", priority: 3 },
  interrupted: { tone: "warning", priority: 2 },
  failed: { tone: "danger", priority: 2 },
  completed: { tone: "info", priority: 1 },
  settled: { tone: "success", priority: 1 },
  idle: { tone: "neutral", priority: 0 },
  cancelled: { tone: "neutral", priority: 0 },
  rolled_back: { tone: "neutral", priority: 0 },
};

const T3_STATUS_SET: ReadonlySet<string> = new Set(T3_THREAD_STATUSES);

export function normalizeT3Status(
  status: string | null | undefined,
): T3ThreadStatus {
  if (typeof status === "string" && T3_STATUS_SET.has(status)) {
    return status as T3ThreadStatus;
  }
  return "idle";
}

export function t3StatusMeta(status: string | null | undefined): T3StatusMeta {
  return T3_STATUS_META[normalizeT3Status(status)];
}

export function primaryT3Link<
  T extends Pick<TaskT3CodeLinkSummary, "t3Status" | "updatedAt">,
>(links: readonly T[] | null | undefined): T | null {
  if (!links?.length) return null;
  let best = links[0];
  let bestPriority = t3StatusMeta(best.t3Status).priority;
  for (let i = 1; i < links.length; i++) {
    const candidate = links[i];
    const priority = t3StatusMeta(candidate.t3Status).priority;
    if (
      priority > bestPriority ||
      (priority === bestPriority && candidate.updatedAt > best.updatedAt)
    ) {
      best = candidate;
      bestPriority = priority;
    }
  }
  return best;
}

export function formatT3LinkMeta(
  link: Pick<
    T3CodeTaskLink,
    "nookAgentName" | "machineName" | "model" | "providerInstanceId"
  >,
): string | null {
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const raw of [
    link.nookAgentName,
    link.machineName,
    link.model ?? link.providerInstanceId,
  ]) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(trimmed);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export type T3ThreadUrlKind = "web" | "native" | "unsupported";

export function classifyT3ThreadUrl(
  url: string | null | undefined,
): T3ThreadUrlKind {
  const trimmed = url?.trim();
  if (!trimmed) return "unsupported";
  if (/^https?:\/\//i.test(trimmed)) return "web";
  if (/^(t3-thread|t3):/i.test(trimmed)) return "native";
  return "unsupported";
}

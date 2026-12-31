import type { T3ThreadStatus } from "@/fetchers/t3-code-integration/types";
import type { T3CodeBoundSession } from "./types";

export type T3SessionVisualTone =
  | "attention"
  | "active"
  | "error"
  | "review"
  | "done"
  | "muted";

export type T3SessionVisualState = {
  tone: T3SessionVisualTone;
  dotClassName: string;
  buttonClassName: string;
  summaryClassName: string;
};

const KNOWN_T3_STATUSES = new Set<string>([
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
]);

const STATUS_DISPLAY_PRIORITY: Record<T3ThreadStatus, number> = {
  waiting: 0,
  running: 1,
  starting: 2,
  preparing: 3,
  queued: 4,
  failed: 5,
  interrupted: 6,
  completed: 7,
  settled: 8,
  idle: 9,
  cancelled: 10,
  rolled_back: 11,
};

const VISUAL_STATES: Record<T3ThreadStatus, T3SessionVisualState> = {
  waiting: {
    tone: "attention",
    dotClassName: "bg-amber-500",
    buttonClassName:
      "bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 active:bg-amber-500/25 dark:text-amber-300",
    summaryClassName: "text-amber-700/90 dark:text-amber-300/90",
  },
  running: {
    tone: "active",
    dotClassName: "bg-blue-500 animate-pulse motion-reduce:animate-none",
    buttonClassName:
      "text-blue-700 hover:bg-blue-500/10 active:bg-blue-500/15 dark:text-blue-300",
    summaryClassName: "text-muted-foreground",
  },
  starting: {
    tone: "active",
    dotClassName: "bg-blue-500 animate-pulse motion-reduce:animate-none",
    buttonClassName:
      "text-blue-700 hover:bg-blue-500/10 active:bg-blue-500/15 dark:text-blue-300",
    summaryClassName: "text-muted-foreground",
  },
  preparing: {
    tone: "active",
    dotClassName: "bg-sky-500",
    buttonClassName:
      "text-sky-700 hover:bg-sky-500/10 active:bg-sky-500/15 dark:text-sky-300",
    summaryClassName: "text-muted-foreground",
  },
  queued: {
    tone: "active",
    dotClassName: "bg-sky-500",
    buttonClassName:
      "text-sky-700 hover:bg-sky-500/10 active:bg-sky-500/15 dark:text-sky-300",
    summaryClassName: "text-muted-foreground",
  },
  failed: {
    tone: "error",
    dotClassName: "bg-destructive",
    buttonClassName:
      "bg-destructive/10 text-destructive hover:bg-destructive/15 active:bg-destructive/20",
    summaryClassName: "text-destructive/90",
  },
  interrupted: {
    tone: "error",
    dotClassName: "bg-orange-500",
    buttonClassName:
      "bg-orange-500/12 text-orange-700 hover:bg-orange-500/20 active:bg-orange-500/25 dark:text-orange-300",
    summaryClassName: "text-orange-700/90 dark:text-orange-300/90",
  },
  completed: {
    tone: "review",
    dotClassName: "bg-sky-500",
    buttonClassName:
      "text-sky-700 hover:bg-sky-500/10 active:bg-sky-500/15 dark:text-sky-300",
    summaryClassName: "text-muted-foreground",
  },
  settled: {
    tone: "done",
    dotClassName: "bg-emerald-500",
    buttonClassName:
      "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/80",
    summaryClassName: "text-muted-foreground",
  },
  idle: {
    tone: "muted",
    dotClassName: "bg-muted-foreground/50",
    buttonClassName:
      "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/80",
    summaryClassName: "text-muted-foreground",
  },
  cancelled: {
    tone: "muted",
    dotClassName: "bg-muted-foreground/50",
    buttonClassName:
      "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/80",
    summaryClassName: "text-muted-foreground",
  },
  rolled_back: {
    tone: "muted",
    dotClassName: "bg-muted-foreground/50",
    buttonClassName:
      "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/80",
    summaryClassName: "text-muted-foreground",
  },
};

export function isKnownT3ThreadStatus(
  status: string | null | undefined,
): status is T3ThreadStatus {
  return typeof status === "string" && KNOWN_T3_STATUSES.has(status);
}

function parseTimestamp(session: T3CodeBoundSession): number {
  const raw = session.updatedAt ?? session.createdAt;
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function statusPriority(status: string | null | undefined): number {
  if (isKnownT3ThreadStatus(status)) {
    return STATUS_DISPLAY_PRIORITY[status];
  }
  return 99;
}

/**
 * Picks the most actionable bound T3 Code session for board/list display:
 * human-attention states (`waiting`) surface first, then active runs, errors,
 * reviewable turns (`completed`), settled sessions, and muted terminal states.
 */
export function selectPrimaryT3CodeSession<T extends T3CodeBoundSession>(
  sessions: readonly T[] | null | undefined,
): T | null {
  if (!sessions || sessions.length === 0) return null;

  let best: T | null = null;
  let bestPriority = Number.POSITIVE_INFINITY;
  let bestTime = Number.NEGATIVE_INFINITY;

  for (const session of sessions) {
    const priority = statusPriority(session.t3Status);
    const time = parseTimestamp(session);
    if (
      !best ||
      priority < bestPriority ||
      (priority === bestPriority && time > bestTime)
    ) {
      best = session;
      bestPriority = priority;
      bestTime = time;
    }
  }

  return best;
}

export function getT3SessionVisualState(
  status: T3ThreadStatus,
): T3SessionVisualState {
  return VISUAL_STATES[status];
}

export function normalizeT3StatusSummary(
  summary: string | null | undefined,
): string | null {
  if (typeof summary !== "string") return null;
  const normalized = summary.replace(/\s+/g, " ").trim();
  return normalized.length > 0 ? normalized : null;
}

export function formatT3SessionTooltip({
  baseLabel,
  statusLabel,
  machineName,
  statusSummary,
  sessionCount,
}: {
  baseLabel: string;
  statusLabel?: string | null;
  machineName?: string | null;
  statusSummary?: string | null;
  sessionCount?: number;
}): string {
  const metaParts = [
    baseLabel,
    statusLabel?.trim() || null,
    machineName?.trim() || null,
    sessionCount && sessionCount > 1 ? `×${sessionCount}` : null,
  ].filter(Boolean);

  const summary = normalizeT3StatusSummary(statusSummary);
  if (!summary) return metaParts.join(" · ");
  return `${metaParts.join(" · ")}\n${summary}`;
}

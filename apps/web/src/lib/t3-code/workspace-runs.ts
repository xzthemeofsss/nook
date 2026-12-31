import type {
  T3ThreadStatus,
  WorkspaceT3CodeRunItem,
} from "@/fetchers/t3-code-integration/types";
import { buildT3CodeThreadUrls, parseT3CodeThreadUrl } from "./links";

export type WorkspaceRunBucketKey = "needsYou" | "running" | "recent";

export type GroupedWorkspaceRuns = {
  needsYou: WorkspaceT3CodeRunItem[];
  running: WorkspaceT3CodeRunItem[];
  recent: WorkspaceT3CodeRunItem[];
};

const NEEDS_YOU_STATUSES = new Set<T3ThreadStatus>([
  "waiting",
  "failed",
  "interrupted",
  "completed",
]);

const RUNNING_STATUSES = new Set<T3ThreadStatus>([
  "preparing",
  "queued",
  "starting",
  "running",
]);

export function classifyWorkspaceRunBucket(
  status: T3ThreadStatus,
): WorkspaceRunBucketKey {
  if (NEEDS_YOU_STATUSES.has(status)) return "needsYou";
  if (RUNNING_STATUSES.has(status)) return "running";
  return "recent";
}

export function groupWorkspaceRuns(
  items: readonly WorkspaceT3CodeRunItem[],
): GroupedWorkspaceRuns {
  const grouped: GroupedWorkspaceRuns = {
    needsYou: [],
    running: [],
    recent: [],
  };
  for (const item of items) {
    grouped[classifyWorkspaceRunBucket(item.t3Status)].push(item);
  }
  return grouped;
}

export function resolveWorkspaceRunDesktopUrl(
  item: Pick<
    WorkspaceT3CodeRunItem,
    "t3ThreadId" | "environmentId" | "t3ThreadUrl"
  >,
): string {
  const parsed = item.t3ThreadUrl
    ? parseT3CodeThreadUrl(item.t3ThreadUrl)
    : null;
  const environmentId = item.environmentId?.trim() || parsed?.environmentId;
  const threadId = item.t3ThreadId.trim() || parsed?.threadId;
  if (environmentId && threadId) {
    return buildT3CodeThreadUrls({ environmentId, threadId }).desktopUrl;
  }
  return item.t3ThreadUrl;
}

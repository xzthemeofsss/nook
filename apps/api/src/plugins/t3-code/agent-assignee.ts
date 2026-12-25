import { isAgentRole } from "@kaneo/permissions";
import type { T3ThreadStatus } from "./types";

export type WorkspaceAgentCandidate = {
  id: string;
  name: string;
  role: string;
};

export type ResolvedWorkspaceAgent = {
  id: string;
  name: string;
};

const ACTIVE_RUN_STATUSES: ReadonlySet<T3ThreadStatus> = new Set([
  "preparing",
  "queued",
  "starting",
  "running",
]);

const CANCELLED_STATUSES: ReadonlySet<T3ThreadStatus> = new Set([
  "cancelled",
  "rolled_back",
]);

function trimNonEmpty(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isActiveRunStatus(status: T3ThreadStatus | null | undefined): boolean {
  return status != null && ACTIVE_RUN_STATUSES.has(status);
}

/**
 * Resolves which workspace agent user should become the task assignee for a
 * T3 Code thread link. Only members with an agent role are eligible.
 */
export function selectWorkspaceAgentAssignee({
  candidates,
  nookAgentId,
  nookAgentName,
  actorUserId,
}: {
  candidates: readonly WorkspaceAgentCandidate[];
  nookAgentId?: string | null;
  nookAgentName?: string | null;
  actorUserId?: string | null;
}): ResolvedWorkspaceAgent | null {
  const agentCandidates = candidates.filter((candidate) =>
    isAgentRole(candidate.role),
  );
  if (agentCandidates.length === 0) return null;

  const trimmedAgentId = trimNonEmpty(nookAgentId);
  if (trimmedAgentId) {
    const byId = agentCandidates.find(
      (candidate) => candidate.id === trimmedAgentId,
    );
    if (byId) {
      return { id: byId.id, name: byId.name };
    }
  }

  const trimmedAgentName = trimNonEmpty(nookAgentName);
  if (trimmedAgentName) {
    const normalizedName = trimmedAgentName.toLowerCase();
    const byName = agentCandidates.filter(
      (candidate) => candidate.name.trim().toLowerCase() === normalizedName,
    );
    if (byName.length === 1 && byName[0]) {
      return { id: byName[0].id, name: byName[0].name };
    }
    if (byName.length > 1) {
      return null;
    }
  }

  const trimmedActorId = trimNonEmpty(actorUserId);
  if (trimmedActorId) {
    const byActor = agentCandidates.find(
      (candidate) => candidate.id === trimmedActorId,
    );
    if (byActor) {
      return { id: byActor.id, name: byActor.name };
    }
  }

  return null;
}

/**
 * Decides whether a T3 Code thread link mutation should sync the task's
 * assignee (`task.userId`) to the resolved workspace agent without clobbering
 * manual reassignments on idempotent/settling updates.
 */
export function shouldSyncT3TaskAssignee({
  syncTaskAssignee,
  integrationActive,
  isNewLink,
  t3Status,
  settled,
  previousStatus,
  previousAgentId,
  previousAgentName,
  resolvedAgent,
}: {
  syncTaskAssignee?: boolean;
  integrationActive?: boolean | null;
  isNewLink: boolean;
  t3Status: T3ThreadStatus;
  settled?: boolean;
  previousStatus?: T3ThreadStatus | null;
  previousAgentId?: string | null;
  previousAgentName?: string | null;
  resolvedAgent: ResolvedWorkspaceAgent | null;
}): boolean {
  if (!resolvedAgent) return false;
  if (syncTaskAssignee !== undefined) return syncTaskAssignee;
  if (integrationActive === false) return false;

  const effectiveStatus: T3ThreadStatus =
    settled === true ? "settled" : t3Status;
  if (CANCELLED_STATUSES.has(effectiveStatus)) return false;

  const reopenedFromSettled =
    (previousStatus === "settled" && effectiveStatus !== "settled") ||
    settled === false;

  if (isNewLink) return true;

  const trimmedPreviousAgentId = trimNonEmpty(previousAgentId);
  const trimmedPreviousAgentName = trimNonEmpty(previousAgentName);
  const agentChanged = trimmedPreviousAgentId
    ? trimmedPreviousAgentId !== resolvedAgent.id
    : trimmedPreviousAgentName
      ? trimmedPreviousAgentName.toLowerCase() !==
        resolvedAgent.name.trim().toLowerCase()
      : true;

  const enteredActiveRun =
    (!isActiveRunStatus(previousStatus) &&
      isActiveRunStatus(effectiveStatus)) ||
    reopenedFromSettled;

  return agentChanged || enteredActiveRun;
}

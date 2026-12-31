import { normalizeExecutionMachine } from "@kaneo/permissions";
import { and, desc, eq, isNull } from "drizzle-orm";
import db from "../../database";
import {
  projectTable,
  t3CodeTaskLinkTable,
  taskTable,
} from "../../database/schema";
import type { T3ThreadStatus } from "../../plugins/t3-code/types";
import { projectAccessCondition } from "../../project-access/project-access-condition";

export type WorkspaceT3CodeRunRow = {
  id: string;
  taskId: string;
  projectId: string;
  integrationId: string | null;
  t3ProjectId: string | null;
  environmentId: string | null;
  machineName: string | null;
  t3ThreadId: string;
  t3ThreadTitle: string | null;
  t3ThreadUrl: string;
  t3Status: T3ThreadStatus;
  statusSummary: string | null;
  latestRunId: string | null;
  nookAgentId: string | null;
  nookAgentName: string | null;
  providerInstanceId: string | null;
  model: string | null;
  runtimeMode: typeof t3CodeTaskLinkTable.$inferSelect.runtimeMode;
  interactionMode: typeof t3CodeTaskLinkTable.$inferSelect.interactionMode;
  lastSyncedAt: Date | null;
  lastMappedColumnSlug: string | null;
  createdAt: Date;
  updatedAt: Date;
  taskNumber: number | null;
  taskTitle: string;
  taskStatus: string;
  taskPriority: string;
  taskExecutionMachine: string | null;
  projectName: string;
  projectSlug: string;
  projectIcon: string | null;
};

const WORKSPACE_RUN_PRIORITY: Record<T3ThreadStatus, number> = {
  waiting: 0,
  failed: 1,
  interrupted: 2,
  running: 3,
  starting: 4,
  preparing: 5,
  queued: 6,
  completed: 7,
  settled: 8,
  idle: 9,
  cancelled: 10,
  rolled_back: 11,
};

const ACTIVE_STATUSES = new Set<T3ThreadStatus>([
  "preparing",
  "queued",
  "starting",
  "running",
]);

const FAILED_STATUSES = new Set<T3ThreadStatus>(["failed", "interrupted"]);

function resolveEffectiveMachine(row: WorkspaceT3CodeRunRow): string | null {
  return (
    normalizeExecutionMachine(row.machineName) ??
    normalizeExecutionMachine(row.taskExecutionMachine)
  );
}

export function buildWorkspaceT3CodeRunsResponse(
  rows: readonly WorkspaceT3CodeRunRow[],
  options?: { machine?: string; limit?: number },
) {
  const machineSet = new Set<string>();
  for (const row of rows) {
    const machine = resolveEffectiveMachine(row);
    if (machine) machineSet.add(machine);
  }
  const machines = [...machineSet].sort((a, b) => a.localeCompare(b));

  const filterMachine = normalizeExecutionMachine(options?.machine);
  const filtered = filterMachine
    ? rows.filter((row) => resolveEffectiveMachine(row) === filterMachine)
    : [...rows];

  const sorted = [...filtered].sort((left, right) => {
    const priorityDiff =
      (WORKSPACE_RUN_PRIORITY[left.t3Status] ?? 99) -
      (WORKSPACE_RUN_PRIORITY[right.t3Status] ?? 99);
    if (priorityDiff !== 0) return priorityDiff;
    const timeDiff = right.updatedAt.getTime() - left.updatedAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    return left.id.localeCompare(right.id);
  });

  let waiting = 0;
  let running = 0;
  let completed = 0;
  let failed = 0;
  let settled = 0;

  for (const item of sorted) {
    if (item.t3Status === "waiting") waiting++;
    else if (ACTIVE_STATUSES.has(item.t3Status)) running++;
    else if (item.t3Status === "completed") completed++;
    else if (FAILED_STATUSES.has(item.t3Status)) failed++;
    else if (item.t3Status === "settled") settled++;
  }

  const limit = options?.limit
    ? Math.min(Math.max(options.limit, 1), 200)
    : 100;

  return {
    summary: {
      needsAttention: waiting + failed + completed,
      waiting,
      running,
      completed,
      failed,
      settled,
      total: sorted.length,
    },
    machines,
    items: sorted.slice(0, limit),
  };
}

export async function getWorkspaceT3CodeLinks({
  workspaceId,
  userId,
  machine,
  limit,
}: {
  workspaceId: string;
  userId: string;
  machine?: string;
  limit?: number;
}) {
  const rows = await db
    .select({
      id: t3CodeTaskLinkTable.id,
      taskId: t3CodeTaskLinkTable.taskId,
      projectId: t3CodeTaskLinkTable.projectId,
      integrationId: t3CodeTaskLinkTable.integrationId,
      t3ProjectId: t3CodeTaskLinkTable.t3ProjectId,
      environmentId: t3CodeTaskLinkTable.environmentId,
      machineName: t3CodeTaskLinkTable.machineName,
      t3ThreadId: t3CodeTaskLinkTable.t3ThreadId,
      t3ThreadTitle: t3CodeTaskLinkTable.t3ThreadTitle,
      t3ThreadUrl: t3CodeTaskLinkTable.t3ThreadUrl,
      t3Status: t3CodeTaskLinkTable.t3Status,
      statusSummary: t3CodeTaskLinkTable.statusSummary,
      latestRunId: t3CodeTaskLinkTable.latestRunId,
      nookAgentId: t3CodeTaskLinkTable.nookAgentId,
      nookAgentName: t3CodeTaskLinkTable.nookAgentName,
      providerInstanceId: t3CodeTaskLinkTable.providerInstanceId,
      model: t3CodeTaskLinkTable.model,
      runtimeMode: t3CodeTaskLinkTable.runtimeMode,
      interactionMode: t3CodeTaskLinkTable.interactionMode,
      lastSyncedAt: t3CodeTaskLinkTable.lastSyncedAt,
      lastMappedColumnSlug: t3CodeTaskLinkTable.lastMappedColumnSlug,
      createdAt: t3CodeTaskLinkTable.createdAt,
      updatedAt: t3CodeTaskLinkTable.updatedAt,
      taskNumber: taskTable.number,
      taskTitle: taskTable.title,
      taskStatus: taskTable.status,
      taskPriority: taskTable.priority,
      taskExecutionMachine: taskTable.executionMachine,
      projectName: projectTable.name,
      projectSlug: projectTable.slug,
      projectIcon: projectTable.icon,
    })
    .from(t3CodeTaskLinkTable)
    .innerJoin(taskTable, eq(t3CodeTaskLinkTable.taskId, taskTable.id))
    .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
    .where(
      and(
        eq(projectTable.workspaceId, workspaceId),
        isNull(projectTable.archivedAt),
        projectAccessCondition(userId, projectTable.id),
      ),
    )
    .orderBy(desc(t3CodeTaskLinkTable.updatedAt))
    .limit(500);

  return buildWorkspaceT3CodeRunsResponse(rows, { machine, limit });
}

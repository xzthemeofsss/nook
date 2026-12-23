import { and, asc, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { externalActor } from "../../activity/external-actor";
import db from "../../database";
import {
  columnTable,
  integrationTable,
  projectTable,
  t3CodeTaskLinkTable,
  taskTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import {
  buildT3ThreadUrl,
  parseStoredT3CodeConfig,
  resolveAgentMapping,
} from "../../plugins/t3-code/config";
import {
  isDoneColumn,
  resolveTargetColumnForT3Status,
} from "../../plugins/t3-code/status-mapping";
import type { T3CodeConfig, T3ThreadStatus } from "../../plugins/t3-code/types";
import {
  publishTaskMutation,
  recordTaskMutation,
} from "../../task/controllers/task-mutation-effects";
import type {
  CreateT3CodeTaskLinkInput,
  UpdateT3CodeTaskLinkInput,
} from "../schema";

type TaskLinkRow = typeof t3CodeTaskLinkTable.$inferSelect;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function trimNullable(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function applyStatusSyncInTransaction({
  tx,
  taskId,
  projectId,
  t3Status,
  settled,
  previousStatus,
  config,
  integrationId,
  actorUserId,
  agentDisplayName,
}: {
  tx: Transaction;
  taskId: string;
  projectId: string;
  t3Status: T3ThreadStatus;
  settled?: boolean;
  previousStatus?: T3ThreadStatus | null;
  config: T3CodeConfig | null;
  integrationId: string | null;
  actorUserId?: string;
  agentDisplayName?: string | null;
}) {
  const [task] = await tx
    .select()
    .from(taskTable)
    .where(and(eq(taskTable.id, taskId), eq(taskTable.projectId, projectId)))
    .for("no key update");

  if (!task) {
    throw new HTTPException(404, { message: "Task not found" });
  }

  const columns = await tx
    .select({
      id: columnTable.id,
      slug: columnTable.slug,
      isFinal: columnTable.isFinal,
    })
    .from(columnTable)
    .where(eq(columnTable.projectId, projectId))
    .orderBy(asc(columnTable.position));

  const currentColumn = columns.find(
    (col) => col.id === task.columnId || col.slug === task.status,
  );

  const targetColumn = resolveTargetColumnForT3Status({
    t3Status,
    settled: settled ?? (t3Status === "settled" ? true : undefined),
    previousStatus,
    currentColumnIsDone: currentColumn ? isDoneColumn(currentColumn) : false,
    configuredMappings: config?.statusMappings,
    columns,
    useDefaultFallback: true,
  });

  if (!targetColumn) {
    return {
      before: task,
      after: task,
      syncedColumnSlug: null,
      statusChanged: false,
      columnChanged: false,
    };
  }

  if (task.status === targetColumn.slug && task.columnId === targetColumn.id) {
    return {
      before: task,
      after: task,
      syncedColumnSlug: targetColumn.slug,
      statusChanged: false,
      columnChanged: false,
    };
  }

  const [updatedTask] = await tx
    .update(taskTable)
    .set({
      status: targetColumn.slug,
      columnId: targetColumn.id,
    })
    .where(eq(taskTable.id, task.id))
    .returning();

  if (!updatedTask) {
    throw new HTTPException(500, {
      message: "Failed to synchronize task status from T3 Code",
    });
  }

  const actor = actorUserId
    ? undefined
    : externalActor(agentDisplayName ?? "T3 Code", null, "t3-code");

  await recordTaskMutation(
    tx,
    task,
    { status: updatedTask.status },
    actorUserId,
    actor ? { externalActor: actor } : undefined,
  );

  return {
    before: task,
    after: updatedTask,
    syncedColumnSlug: targetColumn.slug,
    statusChanged: task.status !== updatedTask.status,
    columnChanged: task.columnId !== updatedTask.columnId,
    sourceIntegrationId: integrationId ?? undefined,
  };
}

async function publishLinkChangeEvents({
  projectId,
  workspaceId,
  taskId,
  userId,
  syncResult,
}: {
  projectId: string;
  workspaceId: string;
  taskId: string;
  userId?: string;
  syncResult?: {
    before: typeof taskTable.$inferSelect;
    after: typeof taskTable.$inferSelect;
    statusChanged: boolean;
    columnChanged: boolean;
    sourceIntegrationId?: string;
  };
}) {
  if (syncResult?.statusChanged) {
    await publishTaskMutation(syncResult.before, syncResult.after, userId, {
      workspaceId,
      fields: ["status"],
      sourceIntegrationId: syncResult.sourceIntegrationId,
    });
  }

  await publishEvent("task.updated", {
    taskId,
    projectId,
    userId: userId ?? null,
    linksChanged: true,
  });
}

export async function getTaskT3CodeLinks(
  taskId: string,
): Promise<TaskLinkRow[]> {
  return db
    .select()
    .from(t3CodeTaskLinkTable)
    .where(eq(t3CodeTaskLinkTable.taskId, taskId))
    .orderBy(desc(t3CodeTaskLinkTable.updatedAt));
}

export async function createOrUpdateTaskT3CodeLink({
  taskId,
  body,
  userId,
}: {
  taskId: string;
  body: CreateT3CodeTaskLinkInput;
  userId?: string;
}) {
  const [taskContext] = await db
    .select({
      taskId: taskTable.id,
      projectId: taskTable.projectId,
      workspaceId: projectTable.workspaceId,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(eq(taskTable.id, taskId))
    .limit(1);

  if (!taskContext) {
    throw new HTTPException(404, { message: "Task not found" });
  }

  const integration = await db.query.integrationTable.findFirst({
    where: and(
      eq(integrationTable.projectId, taskContext.projectId),
      eq(integrationTable.type, "t3-code"),
    ),
  });

  const parsedConfig = integration
    ? parseStoredT3CodeConfig(integration.config)
    : null;

  const matchedAgent = parsedConfig
    ? resolveAgentMapping(parsedConfig, {
        nookAgentId: body.nookAgentId,
        providerInstanceId: body.providerInstanceId,
        model: body.model,
      })
    : undefined;

  const t3ProjectId =
    trimNullable(body.t3ProjectId) ?? parsedConfig?.t3ProjectId ?? null;
  const environmentId =
    trimNullable(body.environmentId) ?? parsedConfig?.environmentId ?? null;
  const t3ThreadUrl =
    trimNullable(body.t3ThreadUrl) ??
    buildT3ThreadUrl({
      threadId: body.t3ThreadId,
      environmentId,
    });

  const nookAgentId =
    trimNullable(body.nookAgentId) ??
    matchedAgent?.nookAgentId ??
    parsedConfig?.defaultAgent?.nookAgentId ??
    null;
  const nookAgentName =
    trimNullable(body.nookAgentName) ??
    matchedAgent?.nookAgentName ??
    parsedConfig?.defaultAgent?.nookAgentName ??
    null;
  const providerInstanceId =
    trimNullable(body.providerInstanceId) ??
    matchedAgent?.providerInstanceId ??
    parsedConfig?.defaultAgent?.providerInstanceId ??
    null;
  const model =
    trimNullable(body.model) ??
    matchedAgent?.model ??
    parsedConfig?.defaultAgent?.model ??
    null;
  const runtimeMode =
    body.runtimeMode ??
    matchedAgent?.runtimeMode ??
    parsedConfig?.defaultAgent?.runtimeMode ??
    null;
  const interactionMode =
    body.interactionMode ??
    matchedAgent?.interactionMode ??
    parsedConfig?.defaultAgent?.interactionMode ??
    null;

  const [existingLink] = await db
    .select({ t3Status: t3CodeTaskLinkTable.t3Status })
    .from(t3CodeTaskLinkTable)
    .where(
      and(
        eq(t3CodeTaskLinkTable.taskId, taskId),
        eq(t3CodeTaskLinkTable.t3ThreadId, body.t3ThreadId),
      ),
    )
    .limit(1);

  const effectiveStatus: T3ThreadStatus = body.settled
    ? "settled"
    : body.t3Status;
  const reopenedFromSettled =
    (existingLink?.t3Status === "settled" && effectiveStatus !== "settled") ||
    body.settled === false;

  const shouldSyncStatus =
    body.syncTaskStatus ??
    Boolean(
      integration?.isActive &&
      parsedConfig?.autoSyncStatus &&
      (effectiveStatus !== "idle" || reopenedFromSettled),
    );

  const now = new Date();

  const { link, syncResult } = await db.transaction(async (tx) => {
    const syncOutcome = shouldSyncStatus
      ? await applyStatusSyncInTransaction({
          tx,
          taskId,
          projectId: taskContext.projectId,
          t3Status: effectiveStatus,
          settled: body.settled,
          previousStatus: existingLink?.t3Status ?? null,
          config: parsedConfig,
          integrationId: integration?.id ?? null,
          actorUserId: userId,
          agentDisplayName: nookAgentName ?? model ?? providerInstanceId,
        })
      : undefined;

    const [saved] = await tx
      .insert(t3CodeTaskLinkTable)
      .values({
        taskId,
        projectId: taskContext.projectId,
        integrationId: integration?.id ?? null,
        t3ProjectId,
        environmentId,
        t3ThreadId: body.t3ThreadId,
        t3ThreadTitle: trimNullable(body.t3ThreadTitle),
        t3ThreadUrl,
        t3Status: effectiveStatus,
        statusSummary: trimNullable(body.statusSummary),
        latestRunId: trimNullable(body.latestRunId),
        nookAgentId,
        nookAgentName,
        providerInstanceId,
        model,
        runtimeMode,
        interactionMode,
        lastSyncedAt: now,
        lastMappedColumnSlug: syncOutcome?.syncedColumnSlug ?? null,
      })
      .onConflictDoUpdate({
        target: [t3CodeTaskLinkTable.taskId, t3CodeTaskLinkTable.t3ThreadId],
        set: {
          integrationId: integration?.id ?? null,
          t3ProjectId,
          environmentId,
          t3ThreadTitle: trimNullable(body.t3ThreadTitle),
          t3ThreadUrl,
          t3Status: effectiveStatus,
          statusSummary: trimNullable(body.statusSummary),
          latestRunId: trimNullable(body.latestRunId),
          nookAgentId,
          nookAgentName,
          providerInstanceId,
          model,
          runtimeMode,
          interactionMode,
          lastSyncedAt: now,
          ...(syncOutcome?.syncedColumnSlug !== undefined
            ? { lastMappedColumnSlug: syncOutcome.syncedColumnSlug }
            : {}),
          updatedAt: now,
        },
      })
      .returning();

    if (!saved) {
      throw new HTTPException(500, {
        message: "Failed to save T3 Code task link",
      });
    }

    return { link: saved, syncResult: syncOutcome };
  });

  await publishLinkChangeEvents({
    projectId: taskContext.projectId,
    workspaceId: taskContext.workspaceId,
    taskId,
    userId,
    syncResult,
  });

  return {
    link,
    taskStatusSyncedTo: syncResult?.syncedColumnSlug ?? null,
  };
}

export async function updateTaskT3CodeLink({
  taskId,
  linkId,
  body,
  userId,
}: {
  taskId: string;
  linkId: string;
  body: UpdateT3CodeTaskLinkInput;
  userId?: string;
}) {
  const [existing] = await db
    .select({
      link: t3CodeTaskLinkTable,
      workspaceId: projectTable.workspaceId,
    })
    .from(t3CodeTaskLinkTable)
    .innerJoin(projectTable, eq(projectTable.id, t3CodeTaskLinkTable.projectId))
    .where(
      and(
        eq(t3CodeTaskLinkTable.id, linkId),
        eq(t3CodeTaskLinkTable.taskId, taskId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new HTTPException(404, { message: "T3 Code task link not found" });
  }

  const integration = await db.query.integrationTable.findFirst({
    where: and(
      eq(integrationTable.projectId, existing.link.projectId),
      eq(integrationTable.type, "t3-code"),
    ),
  });

  const parsedConfig = integration
    ? parseStoredT3CodeConfig(integration.config)
    : null;

  const nextStatus: T3ThreadStatus = body.settled
    ? "settled"
    : body.settled === false &&
        body.t3Status === undefined &&
        existing.link.t3Status === "settled"
      ? "idle"
      : (body.t3Status ?? existing.link.t3Status);
  const statusProvided =
    body.t3Status !== undefined || body.settled !== undefined;
  const shouldSyncStatus =
    body.syncTaskStatus ??
    Boolean(
      statusProvided &&
      (parsedConfig
        ? integration?.isActive && parsedConfig.autoSyncStatus
        : true),
    );

  const nextNookAgentId =
    body.nookAgentId === undefined
      ? existing.link.nookAgentId
      : trimNullable(body.nookAgentId);
  const nextProviderInstanceId =
    body.providerInstanceId === undefined
      ? existing.link.providerInstanceId
      : trimNullable(body.providerInstanceId);
  const nextModel =
    body.model === undefined ? existing.link.model : trimNullable(body.model);

  const matchedAgent = parsedConfig
    ? resolveAgentMapping(parsedConfig, {
        nookAgentId: nextNookAgentId,
        providerInstanceId: nextProviderInstanceId,
        model: nextModel,
      })
    : undefined;

  const nextNookAgentName =
    body.nookAgentName === undefined
      ? (existing.link.nookAgentName ?? matchedAgent?.nookAgentName ?? null)
      : trimNullable(body.nookAgentName);

  const now = new Date();

  const { link, syncResult } = await db.transaction(async (tx) => {
    const syncOutcome = shouldSyncStatus
      ? await applyStatusSyncInTransaction({
          tx,
          taskId,
          projectId: existing.link.projectId,
          t3Status: nextStatus,
          settled: body.settled,
          previousStatus: existing.link.t3Status,
          config: parsedConfig,
          integrationId: integration?.id ?? null,
          actorUserId: userId,
          agentDisplayName:
            nextNookAgentName ?? nextModel ?? nextProviderInstanceId,
        })
      : undefined;

    const [updated] = await tx
      .update(t3CodeTaskLinkTable)
      .set({
        ...(body.t3ThreadTitle !== undefined
          ? { t3ThreadTitle: trimNullable(body.t3ThreadTitle) }
          : {}),
        ...(body.t3ThreadUrl !== undefined
          ? { t3ThreadUrl: body.t3ThreadUrl.trim() }
          : {}),
        ...(statusProvided ? { t3Status: nextStatus } : {}),
        ...(body.statusSummary !== undefined
          ? { statusSummary: trimNullable(body.statusSummary) }
          : {}),
        ...(body.latestRunId !== undefined
          ? { latestRunId: trimNullable(body.latestRunId) }
          : {}),
        ...(body.nookAgentId !== undefined
          ? { nookAgentId: nextNookAgentId }
          : {}),
        ...(body.nookAgentName !== undefined || matchedAgent
          ? { nookAgentName: nextNookAgentName }
          : {}),
        ...(body.providerInstanceId !== undefined
          ? { providerInstanceId: nextProviderInstanceId }
          : {}),
        ...(body.model !== undefined ? { model: nextModel } : {}),
        ...(body.runtimeMode !== undefined
          ? { runtimeMode: body.runtimeMode }
          : {}),
        ...(body.interactionMode !== undefined
          ? { interactionMode: body.interactionMode }
          : {}),
        lastSyncedAt: now,
        ...(syncOutcome?.syncedColumnSlug
          ? { lastMappedColumnSlug: syncOutcome.syncedColumnSlug }
          : {}),
        updatedAt: now,
      })
      .where(eq(t3CodeTaskLinkTable.id, linkId))
      .returning();

    if (!updated) {
      throw new HTTPException(500, {
        message: "Failed to update T3 Code task link",
      });
    }

    return { link: updated, syncResult: syncOutcome };
  });

  await publishLinkChangeEvents({
    projectId: existing.link.projectId,
    workspaceId: existing.workspaceId,
    taskId,
    userId,
    syncResult,
  });

  return {
    link,
    taskStatusSyncedTo: syncResult?.syncedColumnSlug ?? null,
  };
}

export async function deleteTaskT3CodeLink({
  taskId,
  linkId,
  userId,
}: {
  taskId: string;
  linkId: string;
  userId?: string;
}) {
  const [deleted] = await db
    .delete(t3CodeTaskLinkTable)
    .where(
      and(
        eq(t3CodeTaskLinkTable.id, linkId),
        eq(t3CodeTaskLinkTable.taskId, taskId),
      ),
    )
    .returning();

  if (!deleted) {
    throw new HTTPException(404, { message: "T3 Code task link not found" });
  }

  await publishEvent("task.updated", {
    taskId,
    projectId: deleted.projectId,
    userId: userId ?? null,
    linksChanged: true,
  });

  return { id: deleted.id };
}

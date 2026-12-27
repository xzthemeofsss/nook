import { isAgentRole, normalizeExecutionMachine } from "@kaneo/permissions";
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
  userTable,
  workspaceUserTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import {
  type ResolvedWorkspaceAgent,
  selectWorkspaceAgentAssignee,
  shouldSyncT3TaskAssignee,
  type WorkspaceAgentCandidate,
} from "../../plugins/t3-code/agent-assignee";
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
import { findInaccessibleProjectIds } from "../../project-access/find-inaccessible-project-ids";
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

async function getWorkspaceAgentCandidates(
  workspaceId: string,
  tx: Transaction,
): Promise<WorkspaceAgentCandidate[]> {
  return tx
    .select({
      id: userTable.id,
      name: userTable.name,
      role: workspaceUserTable.role,
    })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(workspaceUserTable.userId, userTable.id))
    .where(eq(workspaceUserTable.workspaceId, workspaceId));
}

function resolveLinkMachineName({
  explicit,
  apiKeyMachineName,
  environmentId,
  config,
  existingMachineName,
}: {
  explicit?: string | null;
  apiKeyMachineName?: string | null;
  environmentId?: string | null;
  config: T3CodeConfig | null;
  existingMachineName?: string | null;
}): string | null {
  if (explicit !== undefined) {
    return normalizeExecutionMachine(explicit);
  }
  const fromApiKey = normalizeExecutionMachine(apiKeyMachineName);
  if (fromApiKey) return fromApiKey;
  const fromExisting = normalizeExecutionMachine(existingMachineName);
  if (fromExisting) return fromExisting;
  const configEnvName = normalizeExecutionMachine(config?.environmentName);
  if (
    configEnvName &&
    (!environmentId ||
      !config?.environmentId ||
      environmentId === config.environmentId)
  ) {
    return configEnvName;
  }
  return null;
}

async function applyTaskSyncInTransaction({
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
  shouldSyncStatus,
  shouldSyncAssignee,
  resolvedAgent,
  machineName,
  syncMachineIfAgentAssigned,
  agentCandidateIds,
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
  shouldSyncStatus: boolean;
  shouldSyncAssignee: boolean;
  resolvedAgent: ResolvedWorkspaceAgent | null;
  machineName: string | null;
  syncMachineIfAgentAssigned: boolean;
  agentCandidateIds: ReadonlySet<string>;
}) {
  const [task] = await tx
    .select()
    .from(taskTable)
    .where(and(eq(taskTable.id, taskId), eq(taskTable.projectId, projectId)))
    .for("no key update");

  if (!task) {
    throw new HTTPException(404, { message: "Task not found" });
  }

  let syncedColumnSlug: string | null = null;
  let targetColumn: { id: string; slug: string; isFinal: boolean } | null =
    null;

  if (shouldSyncStatus) {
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

    targetColumn = resolveTargetColumnForT3Status({
      t3Status,
      settled: settled ?? (t3Status === "settled" ? true : undefined),
      previousStatus,
      currentColumnIsDone: currentColumn ? isDoneColumn(currentColumn) : false,
      configuredMappings: config?.statusMappings,
      columns,
      useDefaultFallback: true,
    });
    syncedColumnSlug = targetColumn?.slug ?? null;
  }

  let assignableAgent: ResolvedWorkspaceAgent | null = null;
  if (shouldSyncAssignee && resolvedAgent) {
    const inaccessibleProjectIds = await findInaccessibleProjectIds(
      resolvedAgent.id,
      [projectId],
      tx,
    );
    if (inaccessibleProjectIds.length === 0) {
      assignableAgent = resolvedAgent;
    }
  }

  const syncedAssigneeId = assignableAgent?.id ?? null;
  const needsStatusUpdate = Boolean(
    targetColumn &&
    (task.status !== targetColumn.slug || task.columnId !== targetColumn.id),
  );
  const needsAssigneeUpdate = Boolean(
    assignableAgent && task.userId !== assignableAgent.id,
  );
  const effectiveAssigneeId = assignableAgent?.id ?? task.userId;
  const shouldSyncMachine = Boolean(
    machineName &&
    (shouldSyncAssignee ||
      (syncMachineIfAgentAssigned &&
        effectiveAssigneeId &&
        agentCandidateIds.has(effectiveAssigneeId))),
  );
  const needsMachineUpdate = Boolean(
    shouldSyncMachine && task.executionMachine !== machineName,
  );

  let updatedTask = task;
  if (needsStatusUpdate || needsAssigneeUpdate || needsMachineUpdate) {
    const updateSet: Partial<typeof taskTable.$inferInsert> = {};
    if (needsStatusUpdate && targetColumn) {
      updateSet.status = targetColumn.slug;
      updateSet.columnId = targetColumn.id;
    }
    if (needsAssigneeUpdate && assignableAgent) {
      updateSet.userId = assignableAgent.id;
    }
    if (needsMachineUpdate) {
      updateSet.executionMachine = machineName;
    }

    const [savedTask] = await tx
      .update(taskTable)
      .set(updateSet)
      .where(eq(taskTable.id, task.id))
      .returning();

    if (!savedTask) {
      throw new HTTPException(500, {
        message: "Failed to synchronize task from T3 Code",
      });
    }

    updatedTask = savedTask;

    if (needsStatusUpdate || needsAssigneeUpdate) {
      const actor = actorUserId
        ? undefined
        : externalActor(agentDisplayName ?? "T3 Code", null, "t3-code");

      await recordTaskMutation(
        tx,
        task,
        {
          ...(needsStatusUpdate ? { status: updatedTask.status } : {}),
          ...(needsAssigneeUpdate ? { userId: updatedTask.userId } : {}),
        },
        actorUserId,
        {
          ...(needsAssigneeUpdate && assignableAgent
            ? { assigneeName: assignableAgent.name }
            : {}),
          ...(actor ? { externalActor: actor } : {}),
        },
      );
    }
  }

  return {
    before: task,
    after: updatedTask,
    syncedColumnSlug,
    syncedAssigneeId,
    assigneeName: assignableAgent?.name ?? null,
    statusChanged: task.status !== updatedTask.status,
    columnChanged: task.columnId !== updatedTask.columnId,
    assigneeChanged: task.userId !== updatedTask.userId,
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
    assigneeChanged: boolean;
    assigneeName?: string | null;
    sourceIntegrationId?: string;
  };
}) {
  const changedFields: Array<"status" | "userId"> = [];
  if (syncResult?.statusChanged || syncResult?.columnChanged) {
    changedFields.push("status");
  }
  if (syncResult?.assigneeChanged) {
    changedFields.push("userId");
  }

  if (syncResult && changedFields.length > 0) {
    await publishTaskMutation(syncResult.before, syncResult.after, userId, {
      workspaceId,
      fields: changedFields,
      ...(syncResult.assigneeChanged && syncResult.assigneeName !== undefined
        ? { assigneeName: syncResult.assigneeName }
        : {}),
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
  apiKeyMachineName,
}: {
  taskId: string;
  body: CreateT3CodeTaskLinkInput;
  userId?: string;
  apiKeyMachineName?: string | null;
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

  const [existingLink] = await db
    .select({
      t3Status: t3CodeTaskLinkTable.t3Status,
      nookAgentId: t3CodeTaskLinkTable.nookAgentId,
      nookAgentName: t3CodeTaskLinkTable.nookAgentName,
      machineName: t3CodeTaskLinkTable.machineName,
    })
    .from(t3CodeTaskLinkTable)
    .where(
      and(
        eq(t3CodeTaskLinkTable.taskId, taskId),
        eq(t3CodeTaskLinkTable.t3ThreadId, body.t3ThreadId),
      ),
    )
    .limit(1);

  const resolvedMachineName = resolveLinkMachineName({
    explicit: body.machineName,
    apiKeyMachineName,
    environmentId,
    config: parsedConfig,
    existingMachineName: existingLink?.machineName,
  });

  const bodyNookAgentId = trimNullable(body.nookAgentId);
  const bodyNookAgentName = trimNullable(body.nookAgentName);
  const bodySpecifiesAgent = Boolean(bodyNookAgentId || bodyNookAgentName);

  const nookAgentId =
    bodyNookAgentId ??
    (bodySpecifiesAgent
      ? null
      : (matchedAgent?.nookAgentId ??
        parsedConfig?.defaultAgent?.nookAgentId ??
        existingLink?.nookAgentId ??
        null));
  const nookAgentName =
    bodyNookAgentName ??
    (bodyNookAgentId
      ? matchedAgent?.nookAgentId === bodyNookAgentId
        ? matchedAgent.nookAgentName
        : null
      : (matchedAgent?.nookAgentName ??
        parsedConfig?.defaultAgent?.nookAgentName ??
        existingLink?.nookAgentName ??
        null));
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
    const candidates = await getWorkspaceAgentCandidates(
      taskContext.workspaceId,
      tx,
    );
    const agentCandidateIds = new Set(
      candidates
        .filter((candidate) => isAgentRole(candidate.role))
        .map((candidate) => candidate.id),
    );
    const resolvedAgent = selectWorkspaceAgentAssignee({
      candidates,
      nookAgentId,
      nookAgentName,
      actorUserId: userId,
    });
    const storedNookAgentId = nookAgentId ?? resolvedAgent?.id ?? null;
    const storedNookAgentName = nookAgentName ?? resolvedAgent?.name ?? null;

    const shouldSyncAssignee = shouldSyncT3TaskAssignee({
      syncTaskAssignee: body.syncTaskAssignee,
      integrationActive: integration?.isActive ?? null,
      isNewLink: !existingLink,
      t3Status: effectiveStatus,
      settled: body.settled,
      previousStatus: existingLink?.t3Status ?? null,
      previousAgentId: existingLink?.nookAgentId ?? null,
      previousAgentName: existingLink?.nookAgentName ?? null,
      resolvedAgent,
    });

    const syncMachineIfAgentAssigned = Boolean(
      resolvedMachineName &&
      effectiveStatus !== "cancelled" &&
      effectiveStatus !== "rolled_back" &&
      (!existingLink || body.machineName !== undefined),
    );

    const syncOutcome =
      shouldSyncStatus || shouldSyncAssignee || syncMachineIfAgentAssigned
        ? await applyTaskSyncInTransaction({
            tx,
            taskId,
            projectId: taskContext.projectId,
            t3Status: effectiveStatus,
            settled: body.settled,
            previousStatus: existingLink?.t3Status ?? null,
            config: parsedConfig,
            integrationId: integration?.id ?? null,
            actorUserId: userId,
            agentDisplayName:
              storedNookAgentName ?? model ?? providerInstanceId,
            shouldSyncStatus,
            shouldSyncAssignee,
            resolvedAgent,
            machineName: resolvedMachineName,
            syncMachineIfAgentAssigned,
            agentCandidateIds,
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
        machineName: resolvedMachineName,
        t3ThreadId: body.t3ThreadId,
        t3ThreadTitle: trimNullable(body.t3ThreadTitle),
        t3ThreadUrl,
        t3Status: effectiveStatus,
        statusSummary: trimNullable(body.statusSummary),
        latestRunId: trimNullable(body.latestRunId),
        nookAgentId: storedNookAgentId,
        nookAgentName: storedNookAgentName,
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
          machineName: resolvedMachineName,
          t3ThreadTitle: trimNullable(body.t3ThreadTitle),
          t3ThreadUrl,
          t3Status: effectiveStatus,
          statusSummary: trimNullable(body.statusSummary),
          latestRunId: trimNullable(body.latestRunId),
          nookAgentId: storedNookAgentId,
          nookAgentName: storedNookAgentName,
          providerInstanceId,
          model,
          runtimeMode,
          interactionMode,
          lastSyncedAt: now,
          ...(shouldSyncStatus && syncOutcome?.syncedColumnSlug !== undefined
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
    taskAssigneeSyncedTo: syncResult?.syncedAssigneeId ?? null,
  };
}

export async function updateTaskT3CodeLink({
  taskId,
  linkId,
  body,
  userId,
  apiKeyMachineName,
}: {
  taskId: string;
  linkId: string;
  body: UpdateT3CodeTaskLinkInput;
  userId?: string;
  apiKeyMachineName?: string | null;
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

  const bodyAgentId =
    body.nookAgentId === undefined ? undefined : trimNullable(body.nookAgentId);
  const bodyAgentName =
    body.nookAgentName === undefined
      ? undefined
      : trimNullable(body.nookAgentName);

  const agentNameChanged =
    bodyAgentName !== undefined &&
    (bodyAgentName?.toLowerCase() ?? null) !==
      (trimNullable(existing.link.nookAgentName)?.toLowerCase() ?? null);
  const agentIdChanged =
    bodyAgentId !== undefined &&
    bodyAgentId !== trimNullable(existing.link.nookAgentId);

  const nextProviderInstanceId =
    body.providerInstanceId === undefined
      ? existing.link.providerInstanceId
      : trimNullable(body.providerInstanceId);
  const nextModel =
    body.model === undefined ? existing.link.model : trimNullable(body.model);

  const candidateNookAgentId =
    bodyAgentId !== undefined
      ? bodyAgentId
      : agentNameChanged
        ? null
        : existing.link.nookAgentId;

  const matchedAgent = parsedConfig
    ? resolveAgentMapping(parsedConfig, {
        nookAgentId: candidateNookAgentId,
        providerInstanceId: nextProviderInstanceId,
        model: nextModel,
      })
    : undefined;

  const nextNookAgentId =
    bodyAgentId !== undefined
      ? bodyAgentId
      : agentNameChanged
        ? null
        : existing.link.nookAgentId;

  const nextNookAgentName =
    bodyAgentName !== undefined
      ? bodyAgentName
      : agentIdChanged
        ? matchedAgent?.nookAgentId === bodyAgentId
          ? matchedAgent.nookAgentName
          : null
        : (existing.link.nookAgentName ?? matchedAgent?.nookAgentName ?? null);

  const resolvedMachineName = resolveLinkMachineName({
    explicit: body.machineName,
    apiKeyMachineName,
    environmentId: existing.link.environmentId,
    config: parsedConfig,
    existingMachineName: existing.link.machineName,
  });

  const now = new Date();

  const { link, syncResult } = await db.transaction(async (tx) => {
    const candidates = await getWorkspaceAgentCandidates(
      existing.workspaceId,
      tx,
    );
    const agentCandidateIds = new Set(
      candidates
        .filter((candidate) => isAgentRole(candidate.role))
        .map((candidate) => candidate.id),
    );
    const resolvedAgent = selectWorkspaceAgentAssignee({
      candidates,
      nookAgentId: nextNookAgentId,
      nookAgentName: nextNookAgentName,
      actorUserId: userId,
    });

    const storedNookAgentId =
      nextNookAgentId ??
      (body.nookAgentId === null ? null : (resolvedAgent?.id ?? null));
    const storedNookAgentName =
      nextNookAgentName ??
      (body.nookAgentName === null ? null : (resolvedAgent?.name ?? null));

    const shouldSyncAssignee = shouldSyncT3TaskAssignee({
      syncTaskAssignee: body.syncTaskAssignee,
      integrationActive: integration?.isActive ?? null,
      isNewLink: false,
      t3Status: nextStatus,
      settled: body.settled,
      previousStatus: existing.link.t3Status,
      previousAgentId: existing.link.nookAgentId,
      previousAgentName: existing.link.nookAgentName,
      resolvedAgent,
    });

    const syncMachineIfAgentAssigned = Boolean(
      resolvedMachineName &&
      nextStatus !== "cancelled" &&
      nextStatus !== "rolled_back" &&
      (body.machineName !== undefined ||
        resolvedMachineName !== existing.link.machineName),
    );

    const syncOutcome =
      shouldSyncStatus || shouldSyncAssignee || syncMachineIfAgentAssigned
        ? await applyTaskSyncInTransaction({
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
              storedNookAgentName ?? nextModel ?? nextProviderInstanceId,
            shouldSyncStatus,
            shouldSyncAssignee,
            resolvedAgent,
            machineName: resolvedMachineName,
            syncMachineIfAgentAssigned,
            agentCandidateIds,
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
        ...(body.machineName !== undefined ||
        resolvedMachineName !== existing.link.machineName
          ? { machineName: resolvedMachineName }
          : {}),
        ...(statusProvided ? { t3Status: nextStatus } : {}),
        ...(body.statusSummary !== undefined
          ? { statusSummary: trimNullable(body.statusSummary) }
          : {}),
        ...(body.latestRunId !== undefined
          ? { latestRunId: trimNullable(body.latestRunId) }
          : {}),
        ...(body.nookAgentId !== undefined ||
        storedNookAgentId !== existing.link.nookAgentId
          ? { nookAgentId: storedNookAgentId }
          : {}),
        ...(body.nookAgentName !== undefined ||
        matchedAgent ||
        storedNookAgentName !== existing.link.nookAgentName
          ? { nookAgentName: storedNookAgentName }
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
    taskAssigneeSyncedTo: syncResult?.syncedAssigneeId ?? null,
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

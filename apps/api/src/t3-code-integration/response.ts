import { responseTimestamp, z } from "../openapi";
import {
  t3AgentMappingSchema,
  t3DefaultAgentSchema,
  t3InteractionModeSchema,
  t3RuntimeModeSchema,
  t3StatusMappingsSchema,
  t3ThreadStatusSchema,
} from "../plugins/t3-code/types";

export const t3CodeProjectConnectionSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    t3ProjectId: z.string(),
    t3ProjectTitle: z.string().nullable(),
    workspaceRoot: z.string().nullable(),
    environmentId: z.string().nullable(),
    environmentName: z.string().nullable(),
    defaultAgent: t3DefaultAgentSchema.nullable(),
    agentMappings: z.array(t3AgentMappingSchema),
    statusMappings: t3StatusMappingsSchema,
    autoSyncStatus: z.boolean(),
    syncSecretConfigured: z.boolean(),
    maskedSyncSecret: z.string().nullable(),
    webhookUrl: z.string(),
    isActive: z.boolean(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("T3CodeProjectConnection");

export const t3CodeTaskLinkSchema = z
  .object({
    id: z.string(),
    taskId: z.string(),
    projectId: z.string(),
    integrationId: z.string().nullable(),
    t3ProjectId: z.string().nullable(),
    environmentId: z.string().nullable(),
    machineName: z.string().nullable(),
    t3ThreadId: z.string(),
    t3ThreadTitle: z.string().nullable(),
    t3ThreadUrl: z.string(),
    t3Status: t3ThreadStatusSchema,
    statusSummary: z.string().nullable(),
    latestRunId: z.string().nullable(),
    nookAgentId: z.string().nullable(),
    nookAgentName: z.string().nullable(),
    providerInstanceId: z.string().nullable(),
    model: z.string().nullable(),
    runtimeMode: t3RuntimeModeSchema.nullable(),
    interactionMode: t3InteractionModeSchema.nullable(),
    lastSyncedAt: responseTimestamp.nullable(),
    lastMappedColumnSlug: z.string().nullable(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("T3CodeTaskLink");

export const t3CodeTaskLinkListSchema = z.array(t3CodeTaskLinkSchema);

export const t3CodeTaskLinkMutationResponseSchema = z
  .object({
    link: t3CodeTaskLinkSchema,
    taskStatusSyncedTo: z.string().nullable(),
    taskAssigneeSyncedTo: z.string().nullable(),
  })
  .openapi("T3CodeTaskLinkMutationResponse");

export const t3CodeDeleteResultSchema = z
  .object({ success: z.literal(true) })
  .openapi("T3CodeDeleteResult");

export const t3CodeDeletedLinkSchema = z
  .object({ id: z.string() })
  .openapi("T3CodeDeletedLink");

export const t3CodeWebhookResultSchema = z
  .object({
    status: z.enum(["processed", "skipped"]),
    updatedLinks: z.number().int().min(0),
    syncedTaskIds: z.array(z.string()),
  })
  .openapi("T3CodeWebhookResult");

export const workspaceT3CodeRunItemSchema = t3CodeTaskLinkSchema
  .extend({
    taskNumber: z.number().nullable(),
    taskTitle: z.string(),
    taskStatus: z.string(),
    taskPriority: z.string(),
    taskExecutionMachine: z.string().nullable(),
    projectName: z.string(),
    projectSlug: z.string(),
    projectIcon: z.string().nullable(),
  })
  .openapi("WorkspaceT3CodeRunItem");

export const workspaceT3CodeRunsSummarySchema = z
  .object({
    needsAttention: z.number().int().min(0),
    waiting: z.number().int().min(0),
    running: z.number().int().min(0),
    completed: z.number().int().min(0),
    failed: z.number().int().min(0),
    settled: z.number().int().min(0),
    total: z.number().int().min(0),
  })
  .openapi("WorkspaceT3CodeRunsSummary");

export const workspaceT3CodeRunsResponseSchema = z
  .object({
    summary: workspaceT3CodeRunsSummarySchema,
    machines: z.array(z.string()),
    items: z.array(workspaceT3CodeRunItemSchema),
  })
  .openapi("WorkspaceT3CodeRunsResponse");

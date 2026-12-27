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

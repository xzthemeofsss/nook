import { MAX_EXECUTION_MACHINE_LENGTH } from "@kaneo/permissions";
import {
  t3AgentMappingSchema,
  t3DefaultAgentSchema,
  t3InteractionModeSchema,
  t3RuntimeModeSchema,
  t3StatusMappingsSchema,
  t3ThreadStatusSchema,
} from "../plugins/t3-code/types";
import { isAllowedT3ThreadUrl } from "../plugins/t3-code/config";
import { pagingNumber, z } from "../openapi";

export const projectIdParam = z.object({ projectId: z.string().min(1) });

export const workspaceIdParam = z.object({ workspaceId: z.string().min(1) });

export const workspaceT3CodeLinksQuery = z.object({
  machine: z
    .string()
    .trim()
    .min(1)
    .max(MAX_EXECUTION_MACHINE_LENGTH)
    .optional(),
  limit: pagingNumber(1, 200).optional(),
});

export const taskIdParam = z.object({ taskId: z.string().min(1) });

export const taskLinkParam = taskIdParam.extend({
  linkId: z.string().min(1),
});

export const integrationIdParam = z.object({
  integrationId: z.string().min(1).max(256),
});

const t3ThreadUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    isAllowedT3ThreadUrl,
    "URL must use t3-thread:, t3:, https:, or http:",
  );

export const createT3CodeIntegrationBody = z.object({
  t3ProjectId: z.string().trim().min(1).max(200),
  t3ProjectTitle: z.string().trim().max(200).optional(),
  workspaceRoot: z.string().trim().max(500).optional(),
  environmentId: z.string().trim().max(200).optional(),
  environmentName: z
    .string()
    .trim()
    .max(MAX_EXECUTION_MACHINE_LENGTH)
    .optional(),
  defaultAgent: t3DefaultAgentSchema.nullable().optional(),
  agentMappings: z.array(t3AgentMappingSchema).max(50).optional(),
  statusMappings: t3StatusMappingsSchema.optional(),
  autoSyncStatus: z.boolean().optional(),
  syncSecret: z.string().trim().min(1).max(256).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateT3CodeIntegrationBody = z.object({
  t3ProjectId: z.string().trim().min(1).max(200).optional(),
  t3ProjectTitle: z.string().trim().max(200).nullable().optional(),
  workspaceRoot: z.string().trim().max(500).nullable().optional(),
  environmentId: z.string().trim().max(200).nullable().optional(),
  environmentName: z
    .string()
    .trim()
    .max(MAX_EXECUTION_MACHINE_LENGTH)
    .nullable()
    .optional(),
  defaultAgent: t3DefaultAgentSchema.nullable().optional(),
  agentMappings: z.array(t3AgentMappingSchema).max(50).optional(),
  statusMappings: t3StatusMappingsSchema.optional(),
  autoSyncStatus: z.boolean().optional(),
  syncSecret: z.string().trim().min(1).max(256).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const createT3CodeTaskLinkBody = z.object({
  t3ThreadId: z.string().trim().min(1).max(256),
  t3ThreadTitle: z.string().trim().max(300).optional(),
  t3ThreadUrl: t3ThreadUrlSchema.optional(),
  t3ProjectId: z.string().trim().max(200).optional(),
  environmentId: z.string().trim().max(200).optional(),
  machineName: z
    .string()
    .trim()
    .max(MAX_EXECUTION_MACHINE_LENGTH)
    .nullable()
    .optional(),
  t3Status: t3ThreadStatusSchema.default("idle"),
  settled: z.boolean().optional(),
  statusSummary: z.string().trim().max(500).optional(),
  latestRunId: z.string().trim().max(256).optional(),
  nookAgentId: z.string().trim().max(120).optional(),
  nookAgentName: z.string().trim().max(120).optional(),
  providerInstanceId: z.string().trim().max(120).optional(),
  model: z.string().trim().max(160).optional(),
  runtimeMode: t3RuntimeModeSchema.optional(),
  interactionMode: t3InteractionModeSchema.optional(),
  syncTaskStatus: z.boolean().optional(),
  syncTaskAssignee: z.boolean().optional(),
});

export const updateT3CodeTaskLinkBody = z
  .object({
    t3ThreadTitle: z.string().trim().max(300).nullable().optional(),
    t3ThreadUrl: t3ThreadUrlSchema.optional(),
    machineName: z
      .string()
      .trim()
      .max(MAX_EXECUTION_MACHINE_LENGTH)
      .nullable()
      .optional(),
    t3Status: t3ThreadStatusSchema.optional(),
    settled: z.boolean().optional(),
    statusSummary: z.string().trim().max(500).nullable().optional(),
    latestRunId: z.string().trim().max(256).nullable().optional(),
    nookAgentId: z.string().trim().max(120).nullable().optional(),
    nookAgentName: z.string().trim().max(120).nullable().optional(),
    providerInstanceId: z.string().trim().max(120).nullable().optional(),
    model: z.string().trim().max(160).nullable().optional(),
    runtimeMode: t3RuntimeModeSchema.nullable().optional(),
    interactionMode: t3InteractionModeSchema.nullable().optional(),
    syncTaskStatus: z.boolean().optional(),
    syncTaskAssignee: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one field to update",
  });

export const t3CodeWebhookPayloadSchema = z.object({
  t3ThreadId: z.string().trim().min(1).max(256),
  taskId: z.string().trim().min(1).max(120).optional(),
  t3ThreadTitle: z.string().trim().max(300).optional(),
  t3ThreadUrl: t3ThreadUrlSchema.optional(),
  t3ProjectId: z.string().trim().max(200).optional(),
  environmentId: z.string().trim().max(200).optional(),
  machineName: z
    .string()
    .trim()
    .max(MAX_EXECUTION_MACHINE_LENGTH)
    .nullable()
    .optional(),
  t3Status: t3ThreadStatusSchema,
  settled: z.boolean().optional(),
  statusSummary: z.string().trim().max(500).nullable().optional(),
  latestRunId: z.string().trim().max(256).nullable().optional(),
  nookAgentId: z.string().trim().max(120).optional(),
  nookAgentName: z.string().trim().max(120).optional(),
  providerInstanceId: z.string().trim().max(120).optional(),
  model: z.string().trim().max(160).optional(),
  runtimeMode: t3RuntimeModeSchema.optional(),
  interactionMode: t3InteractionModeSchema.optional(),
  syncTaskAssignee: z.boolean().optional(),
});

export type CreateT3CodeIntegrationInput = z.infer<
  typeof createT3CodeIntegrationBody
>;
export type UpdateT3CodeIntegrationInput = z.infer<
  typeof updateT3CodeIntegrationBody
>;
export type CreateT3CodeTaskLinkInput = z.infer<
  typeof createT3CodeTaskLinkBody
>;
export type UpdateT3CodeTaskLinkInput = z.infer<
  typeof updateT3CodeTaskLinkBody
>;
export type T3CodeWebhookPayload = z.infer<typeof t3CodeWebhookPayloadSchema>;

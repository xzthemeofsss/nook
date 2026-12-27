import { MAX_EXECUTION_MACHINE_LENGTH } from "@kaneo/permissions";
import { z } from "../../openapi";

export const T3_THREAD_STATUSES = [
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

export type T3ThreadStatus = (typeof T3_THREAD_STATUSES)[number];

export const t3ThreadStatusSchema = z.enum(T3_THREAD_STATUSES);

export const T3_RUNTIME_MODES = [
  "approval-required",
  "auto-accept-edits",
  "auto",
  "full-access",
] as const;

export type T3RuntimeMode = (typeof T3_RUNTIME_MODES)[number];

export const t3RuntimeModeSchema = z.enum(T3_RUNTIME_MODES);

export const T3_INTERACTION_MODES = ["default", "plan"] as const;

export type T3InteractionMode = (typeof T3_INTERACTION_MODES)[number];

export const t3InteractionModeSchema = z.enum(T3_INTERACTION_MODES);

export const t3AgentMappingSchema = z
  .object({
    nookAgentId: z.string().trim().min(1).max(120),
    nookAgentName: z.string().trim().min(1).max(120),
    providerInstanceId: z.string().trim().min(1).max(120).optional(),
    model: z.string().trim().min(1).max(160).optional(),
    runtimeMode: t3RuntimeModeSchema.optional(),
    interactionMode: t3InteractionModeSchema.optional(),
  })
  .openapi("T3CodeAgentMapping");

export type T3AgentMapping = z.infer<typeof t3AgentMappingSchema>;

export const t3DefaultAgentSchema = z
  .object({
    nookAgentId: z.string().trim().min(1).max(120).optional(),
    nookAgentName: z.string().trim().min(1).max(120).optional(),
    providerInstanceId: z.string().trim().min(1).max(120).optional(),
    model: z.string().trim().min(1).max(160).optional(),
    runtimeMode: t3RuntimeModeSchema.optional(),
    interactionMode: t3InteractionModeSchema.optional(),
  })
  .openapi("T3CodeDefaultAgent");

export type T3DefaultAgent = z.infer<typeof t3DefaultAgentSchema>;

export const t3StatusMappingsSchema = z
  .partialRecord(t3ThreadStatusSchema, z.string().trim().min(1).max(120))
  .openapi("T3CodeStatusMappings");

export type T3StatusMappings = Partial<Record<T3ThreadStatus, string>>;

export const t3CodeConfigSchema = z.object({
  t3ProjectId: z.string().trim().min(1).max(200),
  t3ProjectTitle: z.string().trim().min(1).max(200).optional(),
  workspaceRoot: z.string().trim().min(1).max(500).optional(),
  environmentId: z.string().trim().min(1).max(200).optional(),
  environmentName: z
    .string()
    .trim()
    .min(1)
    .max(MAX_EXECUTION_MACHINE_LENGTH)
    .optional(),
  defaultAgent: t3DefaultAgentSchema.optional(),
  agentMappings: z.array(t3AgentMappingSchema).max(50).default([]),
  statusMappings: t3StatusMappingsSchema.default({}),
  autoSyncStatus: z.boolean().default(true),
  syncSecret: z.string().trim().min(1).max(256).optional(),
});

export type T3CodeConfig = z.infer<typeof t3CodeConfigSchema>;

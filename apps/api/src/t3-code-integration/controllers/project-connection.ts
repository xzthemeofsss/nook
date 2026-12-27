import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { integrationTable } from "../../database/schema";
import {
  maskSyncSecret,
  normalizeT3CodeConfig,
  parseStoredT3CodeConfig,
  validateT3CodeConfig,
} from "../../plugins/t3-code/config";
import type { T3CodeConfig } from "../../plugins/t3-code/types";
import { normalizeApiServerUrl } from "../../utils/openapi-spec";
import type {
  CreateT3CodeIntegrationInput,
  UpdateT3CodeIntegrationInput,
} from "../schema";

type IntegrationRow = typeof integrationTable.$inferSelect;

export function buildT3CodeWebhookUrl(integrationId: string): string {
  const baseUrl = normalizeApiServerUrl(
    process.env.KANEO_API_URL || "http://localhost:1337",
  ).replace(/\/$/, "");
  return `${baseUrl}/t3-code-integration/webhook/${encodeURIComponent(integrationId)}`;
}

export function toT3CodeProjectConnectionResponse(integration: IntegrationRow) {
  const config = parseStoredT3CodeConfig(integration.config);

  return {
    id: integration.id,
    projectId: integration.projectId,
    t3ProjectId: config.t3ProjectId,
    t3ProjectTitle: config.t3ProjectTitle ?? null,
    workspaceRoot: config.workspaceRoot ?? null,
    environmentId: config.environmentId ?? null,
    environmentName: config.environmentName ?? null,
    defaultAgent: config.defaultAgent ?? null,
    agentMappings: config.agentMappings,
    statusMappings: config.statusMappings,
    autoSyncStatus: config.autoSyncStatus,
    syncSecretConfigured: Boolean(config.syncSecret),
    maskedSyncSecret: maskSyncSecret(config.syncSecret),
    webhookUrl: buildT3CodeWebhookUrl(integration.id),
    isActive: integration.isActive ?? true,
    createdAt: integration.createdAt,
    updatedAt: integration.updatedAt,
  };
}

export async function getStoredT3CodeIntegration(projectId: string) {
  return db.query.integrationTable.findFirst({
    where: and(
      eq(integrationTable.projectId, projectId),
      eq(integrationTable.type, "t3-code"),
    ),
  });
}

export async function getT3CodeIntegration(projectId: string) {
  const integration = await getStoredT3CodeIntegration(projectId);
  if (!integration) return null;
  return toT3CodeProjectConnectionResponse(integration);
}

export async function createT3CodeIntegration({
  projectId,
  body,
}: {
  projectId: string;
  body: CreateT3CodeIntegrationInput;
}) {
  const existing = await getStoredT3CodeIntegration(projectId);
  const existingConfig = existing
    ? parseStoredT3CodeConfig(existing.config)
    : undefined;

  const config = normalizeT3CodeConfig({
    t3ProjectId: body.t3ProjectId,
    t3ProjectTitle: body.t3ProjectTitle,
    workspaceRoot: body.workspaceRoot,
    environmentId: body.environmentId,
    environmentName: body.environmentName,
    defaultAgent: body.defaultAgent ?? undefined,
    agentMappings: body.agentMappings ?? [],
    statusMappings: body.statusMappings ?? {},
    autoSyncStatus: body.autoSyncStatus ?? true,
    syncSecret:
      body.syncSecret === undefined
        ? existingConfig?.syncSecret
        : (body.syncSecret ?? undefined),
  });

  const validation = await validateT3CodeConfig(config);
  if (!validation.valid) {
    throw new HTTPException(400, {
      message: validation.errors?.join(", ") ?? "Invalid T3 Code configuration",
    });
  }

  const isActive = body.isActive ?? true;

  if (existing) {
    const [updated] = await db
      .update(integrationTable)
      .set({
        config: JSON.stringify(config),
        isActive,
        updatedAt: new Date(),
      })
      .where(eq(integrationTable.id, existing.id))
      .returning();

    if (!updated) {
      throw new HTTPException(500, {
        message: "Failed to update T3 Code integration",
      });
    }
    return toT3CodeProjectConnectionResponse(updated);
  }

  const [created] = await db
    .insert(integrationTable)
    .values({
      projectId,
      type: "t3-code",
      config: JSON.stringify(config),
      isActive,
    })
    .returning();

  if (!created) {
    throw new HTTPException(500, {
      message: "Failed to create T3 Code integration",
    });
  }

  return toT3CodeProjectConnectionResponse(created);
}

export async function updateT3CodeIntegration({
  projectId,
  body,
}: {
  projectId: string;
  body: UpdateT3CodeIntegrationInput;
}) {
  const existing = await getStoredT3CodeIntegration(projectId);
  if (!existing) {
    throw new HTTPException(404, {
      message: "T3 Code integration not found",
    });
  }

  const current = parseStoredT3CodeConfig(existing.config);

  const mergedInput: Partial<T3CodeConfig> = {
    t3ProjectId: body.t3ProjectId ?? current.t3ProjectId,
    t3ProjectTitle:
      body.t3ProjectTitle === undefined
        ? current.t3ProjectTitle
        : (body.t3ProjectTitle ?? undefined),
    workspaceRoot:
      body.workspaceRoot === undefined
        ? current.workspaceRoot
        : (body.workspaceRoot ?? undefined),
    environmentId:
      body.environmentId === undefined
        ? current.environmentId
        : (body.environmentId ?? undefined),
    environmentName:
      body.environmentName === undefined
        ? current.environmentName
        : (body.environmentName ?? undefined),
    defaultAgent:
      body.defaultAgent === undefined
        ? current.defaultAgent
        : (body.defaultAgent ?? undefined),
    agentMappings: body.agentMappings ?? current.agentMappings,
    statusMappings: body.statusMappings ?? current.statusMappings,
    autoSyncStatus: body.autoSyncStatus ?? current.autoSyncStatus,
    syncSecret:
      body.syncSecret === undefined
        ? current.syncSecret
        : (body.syncSecret ?? undefined),
  };

  const nextConfig = normalizeT3CodeConfig(mergedInput);
  const validation = await validateT3CodeConfig(nextConfig);
  if (!validation.valid) {
    throw new HTTPException(400, {
      message: validation.errors?.join(", ") ?? "Invalid T3 Code configuration",
    });
  }

  const [updated] = await db
    .update(integrationTable)
    .set({
      config: JSON.stringify(nextConfig),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(integrationTable.id, existing.id))
    .returning();

  if (!updated) {
    throw new HTTPException(500, {
      message: "Failed to update T3 Code integration",
    });
  }

  return toT3CodeProjectConnectionResponse(updated);
}

export async function deleteT3CodeIntegration(projectId: string) {
  const existing = await getStoredT3CodeIntegration(projectId);
  if (!existing) {
    throw new HTTPException(404, {
      message: "T3 Code integration not found",
    });
  }

  await db.delete(integrationTable).where(eq(integrationTable.id, existing.id));

  return { success: true as const };
}

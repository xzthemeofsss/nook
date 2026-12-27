import { desc, eq } from "drizzle-orm";
import db from "../../database";
import { apikeyTable } from "../../database/schema";
import {
  extractApiKeyMachineName,
  parseApiKeyMetadata,
} from "../../utils/api-key-metadata";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function listWorkspaceAgentApiKeys(request: {
  workspaceId: string;
  userId: string;
  allowMultiWorkspace?: boolean;
}) {
  const { workspaceId, userId, allowMultiWorkspace = false } = request;
  await findWorkspaceAgent({
    workspaceId,
    userId,
    requireSingleWorkspace: !allowMultiWorkspace,
  });

  const rows = await db
    .select({
      id: apikeyTable.id,
      name: apikeyTable.name,
      start: apikeyTable.start,
      metadata: apikeyTable.metadata,
      enabled: apikeyTable.enabled,
      createdAt: apikeyTable.createdAt,
      lastRequest: apikeyTable.lastRequest,
      expiresAt: apikeyTable.expiresAt,
    })
    .from(apikeyTable)
    .where(eq(apikeyTable.referenceId, userId))
    .orderBy(desc(apikeyTable.createdAt), desc(apikeyTable.id));

  return {
    apiKeys: rows.map((row) => ({
      id: row.id,
      name: row.name,
      start: row.start,
      machineName: extractApiKeyMachineName(parseApiKeyMetadata(row.metadata)),
      enabled: row.enabled ?? true,
      createdAt: row.createdAt,
      lastUsedAt: row.lastRequest,
      expiresAt: row.expiresAt,
    })),
  };
}

export default listWorkspaceAgentApiKeys;

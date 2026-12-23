import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { apikeyTable } from "../../database/schema";
import { revokeApiKeyConnections } from "../../ws";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function revokeWorkspaceAgentApiKey(request: {
  workspaceId: string;
  userId: string;
  apiKeyId: string;
  allowMultiWorkspace?: boolean;
}) {
  const {
    workspaceId,
    userId,
    apiKeyId,
    allowMultiWorkspace = false,
  } = request;
  await findWorkspaceAgent({
    workspaceId,
    userId,
    requireSingleWorkspace: !allowMultiWorkspace,
  });

  const [revoked] = await db
    .delete(apikeyTable)
    .where(
      and(eq(apikeyTable.id, apiKeyId), eq(apikeyTable.referenceId, userId)),
    )
    .returning({ id: apikeyTable.id });

  if (!revoked) {
    throw new HTTPException(404, { message: "API key not found" });
  }

  await revokeApiKeyConnections(userId, [apiKeyId]);
  return { revoked: 1 };
}

export default revokeWorkspaceAgentApiKey;

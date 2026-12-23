import { HTTPException } from "hono/http-exception";
import { auth } from "../../auth";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function createWorkspaceAgentApiKey(request: {
  workspaceId: string;
  userId: string;
  name: string;
  expiresIn?: number | null;
  allowMultiWorkspace?: boolean;
}) {
  const {
    workspaceId,
    userId,
    expiresIn,
    allowMultiWorkspace = false,
  } = request;
  const name = request.name.trim();
  if (!name) {
    throw new HTTPException(400, { message: "API key name is required" });
  }

  await findWorkspaceAgent({
    workspaceId,
    userId,
    requireSingleWorkspace: !allowMultiWorkspace,
  });

  const created = await auth.api.createApiKey({
    body: {
      userId,
      name,
      ...(typeof expiresIn === "number" ? { expiresIn } : {}),
    },
  });

  if (!created?.key) {
    throw new HTTPException(500, {
      message: "Failed to create API key for agent",
    });
  }

  return {
    id: created.id,
    name: created.name ?? name,
    start: created.start ?? null,
    key: created.key,
    enabled: created.enabled ?? true,
    createdAt: created.createdAt,
    expiresAt: created.expiresAt ?? null,
  };
}

export default createWorkspaceAgentApiKey;

import { type AgentKind, normalizeAgentKind } from "@kaneo/permissions";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { userTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function updateWorkspaceAgent(request: {
  workspaceId: string;
  userId: string;
  name?: string;
  agentKind?: AgentKind | null;
  allowMultiWorkspace?: boolean;
}) {
  const { workspaceId, userId, allowMultiWorkspace = false } = request;
  const name = request.name !== undefined ? request.name.trim() : undefined;
  if (name !== undefined && !name) {
    throw new HTTPException(400, { message: "Agent name is required" });
  }
  if (name === undefined && request.agentKind === undefined) {
    throw new HTTPException(400, {
      message: "Provide name or agentKind to update",
    });
  }

  const agent = await findWorkspaceAgent({
    workspaceId,
    userId,
    requireSingleWorkspace: !allowMultiWorkspace,
  });

  const updateSet: Partial<typeof userTable.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (name !== undefined) {
    updateSet.name = name;
  }
  if (request.agentKind !== undefined) {
    updateSet.agentKind = normalizeAgentKind(request.agentKind);
  }

  const [updated] = await db
    .update(userTable)
    .set(updateSet)
    .where(eq(userTable.id, agent.id))
    .returning({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      image: userTable.image,
      agentKind: userTable.agentKind,
    });

  if (!updated) {
    throw new HTTPException(404, { message: "Agent not found" });
  }

  await publishEvent("project_members.updated", { workspaceId });

  return {
    ...updated,
    role: agent.role,
  };
}

export default updateWorkspaceAgent;

import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { userTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function updateWorkspaceAgent(request: {
  workspaceId: string;
  userId: string;
  name: string;
  allowMultiWorkspace?: boolean;
}) {
  const { workspaceId, userId, allowMultiWorkspace = false } = request;
  const name = request.name.trim();
  if (!name) {
    throw new HTTPException(400, { message: "Agent name is required" });
  }

  const agent = await findWorkspaceAgent({
    workspaceId,
    userId,
    requireSingleWorkspace: !allowMultiWorkspace,
  });

  const [updated] = await db
    .update(userTable)
    .set({ name, updatedAt: new Date() })
    .where(eq(userTable.id, agent.id))
    .returning({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      image: userTable.image,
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

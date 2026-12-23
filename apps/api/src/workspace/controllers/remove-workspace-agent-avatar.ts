import { eq } from "drizzle-orm";
import db from "../../database";
import { userAvatarTable, userTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function removeWorkspaceAgentAvatar(request: {
  workspaceId: string;
  userId: string;
  allowMultiWorkspace?: boolean;
}) {
  const { workspaceId, userId, allowMultiWorkspace = false } = request;

  await db.transaction(async (tx) => {
    const agent = await findWorkspaceAgent({
      workspaceId,
      userId,
      requireSingleWorkspace: !allowMultiWorkspace,
      database: tx,
    });
    await tx
      .delete(userAvatarTable)
      .where(eq(userAvatarTable.userId, agent.id));
    await tx
      .update(userTable)
      .set({ image: null, updatedAt: new Date() })
      .where(eq(userTable.id, agent.id));
  });

  await publishEvent("project_members.updated", { workspaceId });
  return { deleted: true };
}

export default removeWorkspaceAgentAvatar;

import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { userTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { decodeAvatarUpload } from "../../user/avatar";
import saveAvatar from "../../user/controllers/save-avatar";
import { findWorkspaceAgent } from "./find-workspace-agent";

async function setWorkspaceAgentAvatar(request: {
  workspaceId: string;
  userId: string;
  contentType: string;
  data: string;
  allowMultiWorkspace?: boolean;
}) {
  const {
    workspaceId,
    userId,
    contentType,
    data,
    allowMultiWorkspace = false,
  } = request;

  try {
    decodeAvatarUpload({ contentType, data });
  } catch (error) {
    throw new HTTPException(400, {
      message: error instanceof Error ? error.message : "Invalid avatar upload",
    });
  }

  const result = await db.transaction(async (tx) => {
    const agent = await findWorkspaceAgent({
      workspaceId,
      userId,
      requireSingleWorkspace: !allowMultiWorkspace,
      database: tx,
    });
    const avatar = await saveAvatar(
      { userId: agent.id, contentType, data },
      tx,
    );
    await tx
      .update(userTable)
      .set({ image: avatar.url, updatedAt: new Date() })
      .where(eq(userTable.id, agent.id));
    return avatar;
  });

  await publishEvent("project_members.updated", { workspaceId });
  return result;
}

export default setWorkspaceAgentAvatar;

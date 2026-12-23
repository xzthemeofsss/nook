import { createId } from "@paralleldrive/cuid2";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectIconTable, projectTable } from "../../database/schema";
import { decodeAvatarUpload } from "../../user/avatar";
import { buildProjectIconUrl } from "../icon";

export async function saveProjectIcon({
  projectId,
  workspaceId,
  contentType,
  data,
}: {
  projectId: string;
  workspaceId: string;
  contentType: string;
  data: string;
}) {
  const { mimeType, bytes } = decodeAvatarUpload({ contentType, data });

  return db.transaction(async (tx) => {
    const [existingProject] = await tx
      .select({ id: projectTable.id })
      .from(projectTable)
      .where(
        and(
          eq(projectTable.id, projectId),
          eq(projectTable.workspaceId, workspaceId),
        ),
      )
      .for("update");

    if (!existingProject) {
      throw new HTTPException(404, {
        message:
          "Project doesn't exist or doesn't belong to the specified workspace",
      });
    }

    const [saved] = await tx
      .insert(projectIconTable)
      .values({
        projectId,
        mimeType,
        size: bytes.length,
        data: bytes,
      })
      .onConflictDoUpdate({
        target: projectIconTable.projectId,
        set: {
          id: createId(),
          mimeType,
          size: bytes.length,
          data: bytes,
          updatedAt: new Date(),
        },
      })
      .returning({ id: projectIconTable.id });

    if (!saved) {
      throw new Error("Failed to store project icon");
    }

    const url = buildProjectIconUrl(saved.id);
    await tx
      .update(projectTable)
      .set({ icon: url })
      .where(eq(projectTable.id, projectId));

    return { id: saved.id, url, size: bytes.length };
  });
}

export default saveProjectIcon;

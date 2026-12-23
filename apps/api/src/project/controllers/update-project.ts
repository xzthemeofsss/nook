import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectIconTable, projectTable } from "../../database/schema";
import {
  extractProjectIconId,
  isUploadedProjectIconUrl,
  PROJECT_ICON_URL_PREFIX,
} from "../icon";
import {
  findProjectKeyConflict,
  isSameProjectKey,
  projectKeyTakenMessage,
} from "../project-key";

async function updateProject(
  id: string,
  name: string,
  icon: string,
  slug: string,
  description: string,
  isPublic: boolean,
  workspaceId: string,
  canShare: boolean,
  includeSubtasks?: boolean,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(1524, hashtext(${workspaceId}))`,
    );

    const [existingProject] = await tx
      .select()
      .from(projectTable)
      .where(
        and(eq(projectTable.id, id), eq(projectTable.workspaceId, workspaceId)),
      )
      .for("update");

    if (!existingProject) {
      throw new HTTPException(404, {
        message:
          "Project doesn't exist or doesn't belong to the specified workspace",
      });
    }

    if (isPublic !== existingProject.isPublic && !canShare) {
      throw new HTTPException(403, {
        message:
          "Changing project visibility requires the project:share permission",
      });
    }

    if (!isSameProjectKey(slug, existingProject.slug)) {
      const keyConflict = await findProjectKeyConflict(tx, workspaceId, slug, {
        excludeProjectId: id,
      });
      if (keyConflict) {
        throw new HTTPException(409, {
          message: projectKeyTakenMessage(slug, keyConflict.name),
        });
      }
    }

    if (icon.startsWith(PROJECT_ICON_URL_PREFIX)) {
      const iconId = extractProjectIconId(icon);
      if (!iconId) {
        throw new HTTPException(400, {
          message: "Invalid uploaded project icon reference",
        });
      }
      if (icon !== existingProject.icon) {
        const [ownedIcon] = await tx
          .select({ id: projectIconTable.id })
          .from(projectIconTable)
          .where(
            and(
              eq(projectIconTable.id, iconId),
              eq(projectIconTable.projectId, id),
            ),
          )
          .limit(1);
        if (!ownedIcon) {
          throw new HTTPException(400, {
            message: "Invalid uploaded project icon reference",
          });
        }
      }
    }

    const [updatedProject] = await tx
      .update(projectTable)
      .set({
        name,
        icon,
        slug,
        description,
        isPublic,
        ...(includeSubtasks === undefined ? {} : { includeSubtasks }),
      })
      .where(eq(projectTable.id, id))
      .returning();

    if (
      isUploadedProjectIconUrl(existingProject.icon) &&
      icon !== existingProject.icon
    ) {
      await tx
        .delete(projectIconTable)
        .where(eq(projectIconTable.projectId, id));
    }

    return updatedProject;
  });
}

export default updateProject;

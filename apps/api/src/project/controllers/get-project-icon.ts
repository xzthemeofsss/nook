import { eq } from "drizzle-orm";
import db from "../../database";
import { projectIconTable } from "../../database/schema";

export async function getProjectIcon(id: string) {
  const [icon] = await db
    .select({
      id: projectIconTable.id,
      mimeType: projectIconTable.mimeType,
      size: projectIconTable.size,
      data: projectIconTable.data,
      updatedAt: projectIconTable.updatedAt,
    })
    .from(projectIconTable)
    .where(eq(projectIconTable.id, id))
    .limit(1);

  return icon ?? null;
}

export default getProjectIcon;

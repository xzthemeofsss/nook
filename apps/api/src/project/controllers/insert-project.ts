import { eq } from "drizzle-orm";
import type db from "../../database";
import { columnTable, projectTable } from "../../database/schema";
import { grantProjectToRestrictedMember } from "../../project-access/grant-project-to-restricted-member";
import {
  assertProjectKeyAvailable,
  lockProjectOrdering,
  nextProjectPosition,
} from "./project-placement";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type NewProject = {
  workspaceId: string;
  name: string;
  icon: string;
  slug: string;
  description?: string | null;
  userId: string;
};

export type ProjectPlacement = {
  workspaceId: string;
  projectId: string;
  slug: string;
};

export const DEFAULT_PROJECT_COLUMNS = [
  { name: "Backlog", slug: "backlog", position: 0, isFinal: false },
  { name: "To Do", slug: "to-do", position: 1, isFinal: false },
  { name: "In Progress", slug: "in-progress", position: 2, isFinal: false },
  { name: "Done", slug: "done", position: 3, isFinal: true },
  { name: "Canceled", slug: "canceled", position: 4, isFinal: true },
] as const;

async function seedDefaultColumns(tx: Transaction, projectId: string) {
  for (const col of DEFAULT_PROJECT_COLUMNS) {
    await tx.insert(columnTable).values({
      projectId,
      name: col.name,
      slug: col.slug,
      position: col.position,
      isFinal: col.isFinal,
    });
  }
}

export async function insertProject(
  tx: Transaction,
  { workspaceId, name, icon, slug, description, userId }: NewProject,
) {
  // Serialize ordering writes per workspace: without this, two concurrent
  // creates can read the same max(position) and land on the same slot, and a
  // create can interleave with a reorder's renumber. `reorderProjects` takes
  // the same lock with the same key.
  await lockProjectOrdering(tx, workspaceId);
  await assertProjectKeyAvailable(tx, workspaceId, slug);

  // New projects go to the bottom of the workspace's ordering.
  const position = await nextProjectPosition(tx, workspaceId);

  const [createdProject] = await tx
    .insert(projectTable)
    .values({
      workspaceId,
      name,
      icon,
      slug,
      description: description ?? null,
      position,
    })
    .returning();

  if (createdProject) {
    await seedDefaultColumns(tx, createdProject.id);
    await grantProjectToRestrictedMember(tx, {
      workspaceId,
      userId,
      projectId: createdProject.id,
    });
  }

  return createdProject;
}

export async function insertUnplacedProject(
  tx: Transaction,
  { workspaceId, name, icon, slug, description, userId }: NewProject,
) {
  const [createdProject] = await tx
    .insert(projectTable)
    .values({
      workspaceId,
      name,
      icon,
      slug,
      description: description ?? null,
      position: 0,
    })
    .returning();

  if (createdProject) {
    await seedDefaultColumns(tx, createdProject.id);
    await grantProjectToRestrictedMember(tx, {
      workspaceId,
      userId,
      projectId: createdProject.id,
    });
  }

  return createdProject;
}

export async function placeProject(
  tx: Transaction,
  { workspaceId, projectId, slug }: ProjectPlacement,
) {
  await lockProjectOrdering(tx, workspaceId);
  await assertProjectKeyAvailable(tx, workspaceId, slug, projectId);
  const position = await nextProjectPosition(tx, workspaceId, projectId);

  await tx
    .update(projectTable)
    .set({ position })
    .where(eq(projectTable.id, projectId));
}

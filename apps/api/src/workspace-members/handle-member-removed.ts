import { isAgentEmail } from "@kaneo/permissions";
import { eq } from "drizzle-orm";
import { syncWorkspaceSeats } from "../billing/controllers/sync-seats";
import db from "../database";
import { apikeyTable, userTable, workspaceUserTable } from "../database/schema";
import { publishEvent } from "../events";
import { clearMemberProjectAccess } from "../project-access/clear-member-project-access";
import { hasInstanceAdminRole } from "../utils/instance-admin-role";
import { revokeApiKeyConnections, revokeWorkspaceConnections } from "../ws";

export async function handleMemberRemoved(removal: {
  workspaceId: string;
  userId: string;
  userRole: string | null | undefined;
}) {
  const { workspaceId, userId, userRole } = removal;
  await clearMemberProjectAccess(workspaceId, userId).catch((error) => {
    console.error("Project access cleanup failed:", error);
  });
  await publishEvent("project_members.updated", { workspaceId });
  if (!hasInstanceAdminRole(userRole)) {
    await revokeWorkspaceConnections(userId, workspaceId, {
      role: userRole ?? null,
    });
  }

  // If a synthetic workspace agent was removed from its last workspace,
  // revoke its API keys so orphaned tokens stop authenticating immediately.
  await revokeOrphanedAgentApiKeys(userId).catch((error) => {
    console.error("Agent API key cleanup failed:", error);
  });

  void syncWorkspaceSeats(workspaceId).catch((error) => {
    console.error("Seat sync after member remove failed:", error);
  });
}

async function revokeOrphanedAgentApiKeys(userId: string) {
  const [user] = await db
    .select({ email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1);
  if (!user || !isAgentEmail(user.email)) return;

  const [remainingMembership] = await db
    .select({ id: workspaceUserTable.id })
    .from(workspaceUserTable)
    .where(eq(workspaceUserTable.userId, userId))
    .limit(1);
  if (remainingMembership) return;

  const revoked = await db
    .delete(apikeyTable)
    .where(eq(apikeyTable.referenceId, userId))
    .returning({ id: apikeyTable.id });
  if (revoked.length > 0) {
    await revokeApiKeyConnections(
      userId,
      revoked.map((row) => row.id),
    );
  }
}

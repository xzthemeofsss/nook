import { isAgentEmail, isAgentRole } from "@kaneo/permissions";
import { and, eq, ne } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { userTable, workspaceUserTable } from "../../database/schema";
import type { DbOrTx } from "../../project-access/db-or-tx";

export async function findWorkspaceAgent(options: {
  workspaceId: string;
  userId: string;
  requireSingleWorkspace?: boolean;
  database?: DbOrTx;
}) {
  const {
    workspaceId,
    userId,
    requireSingleWorkspace = false,
    database = db,
  } = options;

  const [member] = await database
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      image: userTable.image,
      agentKind: userTable.agentKind,
      role: workspaceUserTable.role,
    })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(workspaceUserTable.userId, userTable.id))
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, userId),
      ),
    )
    .limit(1);

  if (!member) {
    throw new HTTPException(404, { message: "Agent not found" });
  }

  if (!isAgentRole(member.role) || !isAgentEmail(member.email)) {
    throw new HTTPException(400, {
      message: "Member is not a workspace agent",
    });
  }

  if (requireSingleWorkspace) {
    const [otherWorkspace] = await database
      .select({ id: workspaceUserTable.id })
      .from(workspaceUserTable)
      .where(
        and(
          eq(workspaceUserTable.userId, userId),
          ne(workspaceUserTable.workspaceId, workspaceId),
        ),
      )
      .limit(1);

    if (otherWorkspace) {
      throw new HTTPException(403, {
        message:
          "This agent belongs to multiple workspaces. An instance administrator must manage its API keys.",
      });
    }
  }

  return member;
}

import {
  AGENT_ROLE_NAME,
  type AgentKind,
  buildAgentEmail,
  normalizeAgentKind,
} from "@kaneo/permissions";
import { createId } from "@paralleldrive/cuid2";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { userTable, workspaceUserTable } from "../../database/schema";
import type { ProjectAccessMode } from "../../project-access/project-access-mode";
import { replaceMemberProjectAccess } from "../../project-access/replace-member-project-access";
import { resolveProjectAccessRequest } from "../../project-access/resolve-project-access-request";
import { handleMemberAdded } from "../../workspace-members/handle-member-added";

async function createWorkspaceAgent(request: {
  workspaceId: string;
  actorId: string;
  name: string;
  agentKind?: AgentKind | null;
  projectAccess: ProjectAccessMode;
  projectIds: string[];
}) {
  const { workspaceId, actorId, projectAccess, projectIds } = request;
  const name = request.name.trim();
  const agentKind = normalizeAgentKind(request.agentKind);
  if (!name) {
    throw new HTTPException(400, { message: "Agent name is required" });
  }

  const created = await db.transaction(async (tx) => {
    const resolution = await resolveProjectAccessRequest({
      workspaceId,
      actorId,
      targetRole: AGENT_ROLE_NAME,
      projectAccess,
      projectIds,
      database: tx,
    });
    if (!resolution.ok) {
      throw new HTTPException(resolution.status, {
        message: resolution.message,
      });
    }

    const id = createId();
    const email = buildAgentEmail(id);
    const now = new Date();

    await tx.insert(userTable).values({
      id,
      name,
      email,
      emailVerified: true,
      role: "user",
      agentKind,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(workspaceUserTable).values({
      workspaceId,
      userId: id,
      role: AGENT_ROLE_NAME,
      joinedAt: now,
    });

    if (resolution.access.projectAccess === "selected") {
      await replaceMemberProjectAccess(tx, {
        workspaceId,
        userId: id,
        ...resolution.access,
      });
    }

    return {
      id,
      name,
      email,
      image: null,
      agentKind,
      role: AGENT_ROLE_NAME,
    };
  });

  await handleMemberAdded(workspaceId, created.id);
  return created;
}

export default createWorkspaceAgent;

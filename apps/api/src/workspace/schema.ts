import { PROJECT_ACCESS_MODES } from "../project-access/project-access-mode";
import { z } from "../openapi";

export const workspaceIdParam = z.object({ workspaceId: z.string() });

export const workspaceMemberParam = z.object({
  workspaceId: z.string(),
  userId: z.string(),
});

export const workspaceAgentApiKeyParam = z.object({
  workspaceId: z.string(),
  userId: z.string(),
  apiKeyId: z.string(),
});

export const workspaceMembersQuery = z.object({
  projectId: z.string().optional().openapi({
    description:
      "Only return members who can access this project, for example to fill an assignee picker.",
  }),
});

export const updateMemberProjectAccessBody = z.object({
  projectAccess: z.enum(PROJECT_ACCESS_MODES).openapi({
    description:
      '"all" gives access to every project in the workspace, including future ones. "selected" limits the member to projectIds.',
  }),
  projectIds: z.array(z.string()).default([]).openapi({
    description:
      'Projects the member can access when projectAccess is "selected".',
  }),
});

export const createWorkspaceAgentBody = z.object({
  name: z.string().trim().min(1).max(100).openapi({
    description: "Display name for the workspace agent.",
  }),
  projectAccess: z.enum(PROJECT_ACCESS_MODES).default("all").openapi({
    description:
      '"all" gives the agent access to every project in the workspace, including future ones. "selected" limits the agent to projectIds.',
  }),
  projectIds: z.array(z.string()).default([]).openapi({
    description:
      'Projects the agent can access when projectAccess is "selected".',
  }),
});

export const updateWorkspaceAgentBody = z.object({
  name: z.string().trim().min(1).max(100).openapi({
    description: "Updated display name for the workspace agent.",
  }),
});

export const createWorkspaceAgentApiKeyBody = z.object({
  name: z.string().trim().min(1).max(100).openapi({
    description: "Label identifying where this agent API key is used.",
  }),
  expiresIn: z
    .number()
    .int()
    .min(60)
    .max(315_360_000)
    .nullable()
    .optional()
    .openapi({
      description:
        "Optional lifetime in seconds. Omit or pass null for a key that does not expire.",
    }),
});

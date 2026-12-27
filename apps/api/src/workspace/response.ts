import {
  AGENT_KINDS,
  WORKSPACE_CAPABILITY_NAMES,
  type WorkspaceCapability,
} from "@kaneo/permissions";
import { PROJECT_ACCESS_MODES } from "../project-access/project-access-mode";
import { responseTimestamp, z } from "../openapi";

export const workspaceSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    logo: z.string().nullable(),
    description: z.string().nullable(),
    createdAt: responseTimestamp,
    role: z.string().nullable().openapi({
      description:
        "The caller's workspace role: a built-in role (owner, admin, member, agent, viewer) or the name of a custom role defined in the workspace. Several roles are comma-separated, for example owner,viewer. Null when an instance admin views a workspace they are not a member of.",
    }),
  })
  .openapi("Workspace");

export const workspaceListSchema = z.array(workspaceSchema);

export const workspaceMemberSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    image: z.string().nullable(),
    agentKind: z.enum(AGENT_KINDS).nullable().optional().openapi({
      description:
        'Built-in agent kind ("t3", "alma", "codex", or "pi") for typed workspace agents, or null.',
    }),
    role: z.string().openapi({
      description:
        "The member's workspace role: a built-in role (owner, admin, member, agent, viewer) or the name of a custom role defined in the workspace. Several roles are comma-separated, for example owner,viewer.",
    }),
  })
  .openapi("WorkspaceMember");

export const workspaceMemberListSchema = z.array(workspaceMemberSchema);

export const memberProjectAccessSchema = z
  .object({
    userId: z.string(),
    projectAccess: z.enum(PROJECT_ACCESS_MODES),
    projectIds: z.array(z.string()),
  })
  .openapi("MemberProjectAccess");

export const memberProjectAccessListSchema = z
  .array(memberProjectAccessSchema)
  .openapi({
    description:
      "Members limited to selected projects. Members not listed can access every project. Project IDs only include projects the caller can access.",
  });

const capabilityShape = Object.fromEntries(
  WORKSPACE_CAPABILITY_NAMES.map((name) => [name, z.boolean()]),
) as Record<WorkspaceCapability, z.ZodBoolean>;

export const workspaceCapabilitiesSchema = z
  .object(capabilityShape)
  .openapi("WorkspaceCapabilities", {
    description:
      "Whether the caller's roles (and API key scope, if any) allow each named action in the workspace. Mirrors the checks the API enforces.",
  });

export const workspaceAgentApiKeySchema = z
  .object({
    id: z.string(),
    name: z.string().nullable(),
    start: z.string().nullable(),
    machineName: z.string().nullable(),
    enabled: z.boolean(),
    createdAt: responseTimestamp,
    lastUsedAt: responseTimestamp.nullable(),
    expiresAt: responseTimestamp.nullable(),
  })
  .openapi("WorkspaceAgentApiKey");

export const workspaceAgentApiKeyListSchema = z
  .object({
    apiKeys: z.array(workspaceAgentApiKeySchema),
  })
  .openapi("WorkspaceAgentApiKeyList");

export const createdWorkspaceAgentApiKeySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    start: z.string().nullable(),
    machineName: z.string().nullable(),
    key: z.string().openapi({
      description:
        "Full API key secret. Returned only once at creation time and never stored in plain text.",
    }),
    enabled: z.boolean(),
    createdAt: responseTimestamp,
    expiresAt: responseTimestamp.nullable(),
  })
  .openapi("CreatedWorkspaceAgentApiKey");

export const revokedWorkspaceAgentApiKeySchema = z
  .object({
    revoked: z.number().int(),
  })
  .openapi("RevokedWorkspaceAgentApiKey");

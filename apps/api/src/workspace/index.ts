import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { listWorkspaceProjectAccess } from "../project-access/list-workspace-project-access";
import { MAX_AVATAR_BYTES, MAX_AVATAR_REQUEST_BYTES } from "../user/avatar";
import { avatarDeletedSchema, avatarSchema } from "../user/response";
import { uploadAvatarBody } from "../user/schema";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { isInstanceAdmin } from "../utils/is-instance-admin";
import {
  requireApiKeyScope,
  requireWorkspacePermission,
  workspacePermissionChecker,
} from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createWorkspaceAgentCtrl from "./controllers/create-workspace-agent";
import createWorkspaceAgentApiKeyCtrl from "./controllers/create-workspace-agent-api-key";
import getMyCapabilitiesCtrl from "./controllers/get-my-capabilities";
import getMyProjectAccessCtrl from "./controllers/get-my-project-access";
import getWorkspaceCtrl from "./controllers/get-workspace";
import getWorkspaceMembersCtrl from "./controllers/get-workspace-members";
import listWorkspaceAgentApiKeysCtrl from "./controllers/list-workspace-agent-api-keys";
import listWorkspacesCtrl from "./controllers/list-workspaces";
import removeWorkspaceAgentAvatarCtrl from "./controllers/remove-workspace-agent-avatar";
import revokeWorkspaceAgentApiKeyCtrl from "./controllers/revoke-workspace-agent-api-key";
import setWorkspaceAgentAvatarCtrl from "./controllers/set-workspace-agent-avatar";
import updateMemberProjectAccessCtrl from "./controllers/update-member-project-access";
import updateWorkspaceAgentCtrl from "./controllers/update-workspace-agent";
import {
  createdWorkspaceAgentApiKeySchema,
  memberProjectAccessListSchema,
  memberProjectAccessSchema,
  revokedWorkspaceAgentApiKeySchema,
  workspaceAgentApiKeyListSchema,
  workspaceCapabilitiesSchema,
  workspaceListSchema,
  workspaceMemberListSchema,
  workspaceMemberSchema,
  workspaceSchema,
} from "./response";
import {
  createWorkspaceAgentApiKeyBody,
  createWorkspaceAgentBody,
  updateMemberProjectAccessBody,
  updateWorkspaceAgentBody,
  workspaceAgentApiKeyParam,
  workspaceIdParam,
  workspaceMemberParam,
  workspaceMembersQuery,
} from "./schema";

const listWorkspacesRoute = createRoute({
  method: "get",
  operationId: "listWorkspaces",
  path: "/",
  tags: ["Workspaces"],
  summary: "List workspaces",
  description:
    "List the workspaces where one of the caller's roles grants workspace:read, with the caller's role, sorted by name. Instance admins get every workspace they are a member of, and only those. Archived workspaces are left out.",
  middleware: [requireApiKeyScope({ workspace: ["read"] })] as const,
  responses: {
    200: jsonResponse("The caller's workspaces", workspaceListSchema),
    403: errorResponse("The API key lacks workspace:read"),
  },
});

const getWorkspaceRoute = createRoute({
  method: "get",
  operationId: "getWorkspace",
  path: "/{workspaceId}",
  tags: ["Workspaces"],
  summary: "Get workspace",
  description:
    "Get a workspace where one of the caller's roles grants workspace:read, with the caller's role. Instance admins can get any workspace, with a null role when they are not a member. An archived workspace returns 403 with the code WORKSPACE_ARCHIVED to anyone who could otherwise read it.",
  middleware: [requireApiKeyScope({ workspace: ["read"] })] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse("The workspace", workspaceSchema),
    403: errorResponse(
      "The API key lacks workspace:read, or the workspace is archived (code WORKSPACE_ARCHIVED)",
    ),
    404: errorResponse(
      "Workspace not found, the caller is not a member of it, or none of their roles grants workspace:read",
    ),
  },
});

const getWorkspaceMembersRoute = createRoute({
  method: "get",
  operationId: "getWorkspaceMembers",
  path: "/{workspaceId}/members",
  tags: ["Workspaces"],
  summary: "Get workspace members",
  description:
    "Get all members of a workspace, with their role. Pass projectId to get only the members who can access that project.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ workspace: ["read"] }),
  ] as const,
  request: { params: workspaceIdParam, query: workspaceMembersQuery },
  responses: {
    200: jsonResponse("List of workspace members", workspaceMemberListSchema),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse(
      "Workspace not found, or project not found in this workspace",
    ),
  },
});

const getWorkspaceProjectAccessRoute = createRoute({
  method: "get",
  operationId: "getWorkspaceProjectAccess",
  path: "/{workspaceId}/project-access",
  tags: ["Workspaces"],
  summary: "Get member project access",
  description:
    "List the members who are limited to selected projects, with the projects each one can access. Everyone else in the workspace can access every project. A caller whose own access is limited only sees the projects they can access.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "Members limited to selected projects",
      memberProjectAccessListSchema,
    ),
    403: errorResponse("Missing member:update permission"),
    404: errorResponse("Workspace not found"),
  },
});

const getMyProjectAccessRoute = createRoute({
  method: "get",
  operationId: "getMyProjectAccess",
  path: "/{workspaceId}/project-access/me",
  tags: ["Workspaces"],
  summary: "Get my project access",
  description:
    "Get the caller's own project access in the workspace: every project, or the selected projects they're limited to. Owners and instance admins always get every project.",
  middleware: [workspaceAccess.fromParam("workspaceId")] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse("The caller's project access", memberProjectAccessSchema),
    404: errorResponse("Workspace not found"),
  },
});

const getMyCapabilitiesRoute = createRoute({
  method: "get",
  operationId: "getMyWorkspaceCapabilities",
  path: "/{workspaceId}/capabilities",
  tags: ["Workspaces"],
  summary: "Get my workspace capabilities",
  description:
    "Check every named workspace action for the caller in one request: which of them the caller's roles allow, narrowed by the API key's scope when one is used. Instance admins are allowed everything.",
  middleware: [workspaceAccess.fromParam("workspaceId")] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "The caller's capabilities in the workspace",
      workspaceCapabilitiesSchema,
    ),
    404: errorResponse("Workspace not found"),
  },
});

const updateMemberProjectAccessRoute = createRoute({
  method: "put",
  operationId: "updateMemberProjectAccess",
  path: "/{workspaceId}/members/{userId}/project-access",
  tags: ["Workspaces"],
  summary: "Update member project access",
  description:
    "Give a member access to every project, or limit them to selected projects. Owners always access every project, and you can't change your own access or give access to projects you can't access yourself.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: {
    params: workspaceMemberParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: updateMemberProjectAccessBody },
      },
    },
  },
  responses: {
    200: jsonResponse("The member's project access", memberProjectAccessSchema),
    400: errorResponse(
      "Invalid body, the member is an owner, or a project is not in this workspace",
    ),
    403: errorResponse(
      "Missing member:update permission, changing your own access, or granting a project you can't access",
    ),
    404: errorResponse("Workspace or member not found"),
  },
});

const createWorkspaceAgentRoute = createRoute({
  method: "post",
  operationId: "createWorkspaceAgent",
  path: "/{workspaceId}/agents",
  tags: ["Workspaces"],
  summary: "Create workspace agent",
  description:
    "Create a dedicated agent identity in this workspace with the built-in agent role. Optionally limit it to selected projects.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["create"] }),
  ] as const,
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: createWorkspaceAgentBody },
      },
    },
  },
  responses: {
    201: jsonResponse("The created workspace agent", workspaceMemberSchema),
    400: errorResponse(
      "Invalid body, or a selected project is not in this workspace",
    ),
    403: errorResponse(
      "Missing member:create permission, or granting access to a project you can't access",
    ),
    404: errorResponse("Workspace not found"),
  },
});

const updateWorkspaceAgentRoute = createRoute({
  method: "patch",
  operationId: "updateWorkspaceAgent",
  path: "/{workspaceId}/agents/{userId}",
  tags: ["Workspaces"],
  summary: "Rename workspace agent",
  description: "Update the display name of a dedicated workspace agent.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: {
    params: workspaceMemberParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: updateWorkspaceAgentBody },
      },
    },
  },
  responses: {
    200: jsonResponse("The updated workspace agent", workspaceMemberSchema),
    400: errorResponse("Invalid body, or target member is not an agent"),
    403: errorResponse("Missing member:update permission"),
    404: errorResponse("Workspace or agent not found"),
  },
});

const listWorkspaceAgentApiKeysRoute = createRoute({
  method: "get",
  operationId: "listWorkspaceAgentApiKeys",
  path: "/{workspaceId}/agents/{userId}/api-keys",
  tags: ["Workspaces"],
  summary: "List workspace agent API keys",
  description:
    "List API key metadata for a dedicated workspace agent. Key secrets and hashes are never returned.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: { params: workspaceMemberParam },
  responses: {
    200: jsonResponse(
      "API keys belonging to the workspace agent",
      workspaceAgentApiKeyListSchema,
    ),
    400: errorResponse("Target member is not a workspace agent"),
    403: errorResponse(
      "Missing member:update permission, or agent belongs to multiple workspaces",
    ),
    404: errorResponse("Workspace or agent not found"),
  },
});

const createWorkspaceAgentApiKeyRoute = createRoute({
  method: "post",
  operationId: "createWorkspaceAgentApiKey",
  path: "/{workspaceId}/agents/{userId}/api-keys",
  tags: ["Workspaces"],
  summary: "Create workspace agent API key",
  description:
    "Issue a new API key authenticating as this workspace agent. The plaintext key is returned only once.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: {
    params: workspaceMemberParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: createWorkspaceAgentApiKeyBody },
      },
    },
  },
  responses: {
    201: jsonResponse(
      "The created workspace agent API key",
      createdWorkspaceAgentApiKeySchema,
    ),
    400: errorResponse("Invalid body, or target member is not an agent"),
    403: errorResponse(
      "Missing member:update permission, or agent belongs to multiple workspaces",
    ),
    404: errorResponse("Workspace or agent not found"),
  },
});

const revokeWorkspaceAgentApiKeyRoute = createRoute({
  method: "delete",
  operationId: "revokeWorkspaceAgentApiKey",
  path: "/{workspaceId}/agents/{userId}/api-keys/{apiKeyId}",
  tags: ["Workspaces"],
  summary: "Revoke workspace agent API key",
  description:
    "Revoke an API key belonging to a workspace agent and close its active WebSocket connections.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: { params: workspaceAgentApiKeyParam },
  responses: {
    200: jsonResponse("Revocation result", revokedWorkspaceAgentApiKeySchema),
    400: errorResponse("Target member is not a workspace agent"),
    403: errorResponse(
      "Missing member:update permission, or agent belongs to multiple workspaces",
    ),
    404: errorResponse("Workspace, agent, or API key not found"),
  },
});

const setWorkspaceAgentAvatarRoute = createRoute({
  method: "put",
  operationId: "setWorkspaceAgentAvatar",
  path: "/{workspaceId}/agents/{userId}/avatar",
  tags: ["Workspaces"],
  summary: "Set workspace agent avatar",
  description: `Upload a base64 encoded avatar (PNG, JPEG, or WebP, up to ${Math.floor(
    MAX_AVATAR_BYTES / 1024,
  )}KB) for a dedicated workspace agent.`,
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
    boundedRequestBody(MAX_AVATAR_REQUEST_BYTES),
  ] as const,
  request: {
    params: workspaceMemberParam,
    body: {
      required: true,
      content: { "application/json": { schema: uploadAvatarBody } },
    },
  },
  responses: {
    200: jsonResponse("Avatar stored", avatarSchema),
    400: errorResponse(
      "Invalid image upload, or target member is not a workspace agent",
    ),
    403: errorResponse(
      "Missing member:update permission, or agent belongs to multiple workspaces",
    ),
    404: errorResponse("Workspace or agent not found"),
  },
});

const removeWorkspaceAgentAvatarRoute = createRoute({
  method: "delete",
  operationId: "removeWorkspaceAgentAvatar",
  path: "/{workspaceId}/agents/{userId}/avatar",
  tags: ["Workspaces"],
  summary: "Remove workspace agent avatar",
  description: "Remove the uploaded avatar from a dedicated workspace agent.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: { params: workspaceMemberParam },
  responses: {
    200: jsonResponse("Avatar removed", avatarDeletedSchema),
    400: errorResponse("Target member is not a workspace agent"),
    403: errorResponse(
      "Missing member:update permission, or agent belongs to multiple workspaces",
    ),
    404: errorResponse("Workspace or agent not found"),
  },
});

const workspace = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listWorkspacesRoute, async (c) =>
    c.json(await listWorkspacesCtrl(c.get("userId")), 200),
  )
  .openapi(getWorkspaceRoute, async (c) =>
    c.json(
      await getWorkspaceCtrl(c.req.valid("param").workspaceId, c.get("userId")),
      200,
    ),
  )
  .openapi(getWorkspaceMembersRoute, async (c) =>
    c.json(
      await getWorkspaceMembersCtrl({
        workspaceId: c.get("workspaceId"),
        userId: c.get("userId"),
        projectId: c.req.valid("query").projectId,
      }),
      200,
    ),
  )
  .openapi(getMyProjectAccessRoute, async (c) =>
    c.json(
      await getMyProjectAccessCtrl(c.get("workspaceId"), c.get("userId")),
      200,
    ),
  )
  .openapi(getMyCapabilitiesRoute, async (c) =>
    c.json(getMyCapabilitiesCtrl(await workspacePermissionChecker(c)), 200),
  )
  .openapi(getWorkspaceProjectAccessRoute, async (c) =>
    c.json(
      await listWorkspaceProjectAccess(c.get("workspaceId"), c.get("userId")),
      200,
    ),
  )
  .openapi(updateMemberProjectAccessRoute, async (c) => {
    const { userId } = c.req.valid("param");
    const body = c.req.valid("json");
    return c.json(
      await updateMemberProjectAccessCtrl({
        workspaceId: c.get("workspaceId"),
        actorId: c.get("userId"),
        userId,
        projectAccess: body.projectAccess,
        projectIds: body.projectIds,
      }),
      200,
    );
  })
  .openapi(createWorkspaceAgentRoute, async (c) => {
    const body = c.req.valid("json");
    return c.json(
      await createWorkspaceAgentCtrl({
        workspaceId: c.get("workspaceId"),
        actorId: c.get("userId"),
        name: body.name,
        agentKind: body.agentKind,
        projectAccess: body.projectAccess,
        projectIds: body.projectIds,
      }),
      201,
    );
  })
  .openapi(updateWorkspaceAgentRoute, async (c) => {
    const { userId } = c.req.valid("param");
    const body = c.req.valid("json");
    return c.json(
      await updateWorkspaceAgentCtrl({
        workspaceId: c.get("workspaceId"),
        userId,
        name: body.name,
        agentKind: body.agentKind,
        allowMultiWorkspace: await isInstanceAdmin(c),
      }),
      200,
    );
  })
  .openapi(listWorkspaceAgentApiKeysRoute, async (c) => {
    const { userId } = c.req.valid("param");
    return c.json(
      await listWorkspaceAgentApiKeysCtrl({
        workspaceId: c.get("workspaceId"),
        userId,
        allowMultiWorkspace: await isInstanceAdmin(c),
      }),
      200,
    );
  })
  .openapi(createWorkspaceAgentApiKeyRoute, async (c) => {
    const { userId } = c.req.valid("param");
    const body = c.req.valid("json");
    return c.json(
      await createWorkspaceAgentApiKeyCtrl({
        workspaceId: c.get("workspaceId"),
        userId,
        name: body.name,
        machineName: body.machineName,
        expiresIn: body.expiresIn,
        allowMultiWorkspace: await isInstanceAdmin(c),
      }),
      201,
    );
  })
  .openapi(revokeWorkspaceAgentApiKeyRoute, async (c) => {
    const { userId, apiKeyId } = c.req.valid("param");
    return c.json(
      await revokeWorkspaceAgentApiKeyCtrl({
        workspaceId: c.get("workspaceId"),
        userId,
        apiKeyId,
        allowMultiWorkspace: await isInstanceAdmin(c),
      }),
      200,
    );
  })
  .openapi(setWorkspaceAgentAvatarRoute, async (c) => {
    const { userId } = c.req.valid("param");
    const body = c.req.valid("json");
    return c.json(
      await setWorkspaceAgentAvatarCtrl({
        workspaceId: c.get("workspaceId"),
        userId,
        contentType: body.contentType,
        data: body.data,
        allowMultiWorkspace: await isInstanceAdmin(c),
      }),
      200,
    );
  })
  .openapi(removeWorkspaceAgentAvatarRoute, async (c) => {
    const { userId } = c.req.valid("param");
    return c.json(
      await removeWorkspaceAgentAvatarCtrl({
        workspaceId: c.get("workspaceId"),
        userId,
        allowMultiWorkspace: await isInstanceAdmin(c),
      }),
      200,
    );
  });

export default workspace;

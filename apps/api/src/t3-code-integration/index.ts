import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import {
  createT3CodeIntegration,
  deleteT3CodeIntegration,
  getT3CodeIntegration,
  updateT3CodeIntegration,
} from "./controllers/project-connection";
import {
  createOrUpdateTaskT3CodeLink,
  deleteTaskT3CodeLink,
  getTaskT3CodeLinks,
  updateTaskT3CodeLink,
} from "./controllers/task-links";
import { getWorkspaceT3CodeLinks } from "./controllers/workspace-links";
import {
  t3CodeDeletedLinkSchema,
  t3CodeDeleteResultSchema,
  t3CodeProjectConnectionSchema,
  t3CodeTaskLinkListSchema,
  t3CodeTaskLinkMutationResponseSchema,
  workspaceT3CodeRunsResponseSchema,
} from "./response";
import {
  createT3CodeIntegrationBody,
  createT3CodeTaskLinkBody,
  projectIdParam,
  taskIdParam,
  taskLinkParam,
  updateT3CodeIntegrationBody,
  updateT3CodeTaskLinkBody,
  workspaceIdParam,
  workspaceT3CodeLinksQuery,
} from "./schema";

const manageProject = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

const readProject = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ project: ["read"] }),
];

const readTask = [
  workspaceAccess.fromTaskId("taskId"),
  requireWorkspacePermission({ task: ["read"] }),
];

const updateTask = [
  workspaceAccess.fromTaskId("taskId"),
  requireWorkspacePermission({ task: ["update"] }),
];

const readWorkspaceRuns = [
  workspaceAccess.fromParam("workspaceId"),
  requireWorkspacePermission({ project: ["read"] }),
];

const getWorkspaceLinksRoute = createRoute({
  method: "get",
  path: "/workspace/{workspaceId}/links",
  operationId: "getWorkspaceT3CodeLinks",
  tags: ["T3 Code"],
  summary: "List T3 Code runs across accessible projects in a workspace",
  description:
    "Return aggregated T3 Code thread links across all accessible non-archived projects in the workspace, sorted by urgency with summary counts and execution machines.",
  middleware: readWorkspaceRuns,
  request: {
    params: workspaceIdParam,
    query: workspaceT3CodeLinksQuery,
  },
  responses: {
    200: jsonResponse(
      "Aggregated workspace T3 Code runs",
      workspaceT3CodeRunsResponseSchema,
    ),
    403: errorResponse("Workspace access denied"),
  },
});

const getProjectIntegrationRoute = createRoute({
  method: "get",
  path: "/project/{projectId}",
  operationId: "getT3CodeProjectIntegration",
  tags: ["T3 Code"],
  summary: "Get T3 Code project connection",
  description:
    "Get the T3 Code project binding, agent mappings, and status sync configuration for a project, or null when disconnected.",
  middleware: readProject,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "T3 Code project connection, or null when disconnected",
      t3CodeProjectConnectionSchema.nullable(),
    ),
    403: errorResponse("Project access denied"),
    404: errorResponse("Project not found"),
  },
});

const createProjectIntegrationRoute = createRoute({
  method: "post",
  path: "/project/{projectId}",
  operationId: "createT3CodeProjectIntegration",
  tags: ["T3 Code"],
  summary: "Connect a T3 Code project",
  description:
    "Bind a Nook project to a T3 Code project with optional agent mappings, status mappings, and sync secret.",
  middleware: manageProject,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createT3CodeIntegrationBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Stored T3 Code project connection",
      t3CodeProjectConnectionSchema,
    ),
    400: errorResponse("Invalid T3 Code connection settings"),
    403: errorResponse("Workspace manage_settings permission required"),
    404: errorResponse("Project not found"),
  },
});

const updateProjectIntegrationRoute = createRoute({
  method: "patch",
  path: "/project/{projectId}",
  operationId: "updateT3CodeProjectIntegration",
  tags: ["T3 Code"],
  summary: "Update T3 Code project connection",
  description:
    "Update T3 Code project linkage, agent mappings, status mappings, or sync secret. Pass null for syncSecret to clear it.",
  middleware: manageProject,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateT3CodeIntegrationBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated T3 Code project connection",
      t3CodeProjectConnectionSchema,
    ),
    400: errorResponse("Invalid resulting T3 Code connection settings"),
    403: errorResponse("Workspace manage_settings permission required"),
    404: errorResponse("Project or T3 Code connection not found"),
  },
});

const deleteProjectIntegrationRoute = createRoute({
  method: "delete",
  path: "/project/{projectId}",
  operationId: "deleteT3CodeProjectIntegration",
  tags: ["T3 Code"],
  summary: "Disconnect T3 Code project",
  description: "Remove the T3 Code project binding from a Nook project.",
  middleware: manageProject,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("Disconnected T3 Code project", t3CodeDeleteResultSchema),
    403: errorResponse("Workspace manage_settings permission required"),
    404: errorResponse("Project or T3 Code connection not found"),
  },
});

const getTaskLinksRoute = createRoute({
  method: "get",
  path: "/task/{taskId}/links",
  operationId: "getTaskT3CodeLinks",
  tags: ["T3 Code"],
  summary: "List T3 Code thread links for a task",
  description:
    "Return all T3 Code threads linked to the task along with their agent metadata and execution status.",
  middleware: readTask,
  request: { params: taskIdParam },
  responses: {
    200: jsonResponse("Linked T3 Code threads", t3CodeTaskLinkListSchema),
    403: errorResponse("No access to the task, or missing task:read"),
    404: errorResponse("Task not found"),
  },
});

const createTaskLinkRoute = createRoute({
  method: "post",
  path: "/task/{taskId}/links",
  operationId: "createTaskT3CodeLink",
  tags: ["T3 Code"],
  summary: "Link a T3 Code thread to a task",
  description:
    "Bind a T3 Code thread (and its agent and status) to a Nook task. Linking the same thread ID again updates the existing record idempotently.",
  middleware: updateTask,
  request: {
    params: taskIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createT3CodeTaskLinkBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Linked T3 Code thread and optional synced Nook status",
      t3CodeTaskLinkMutationResponseSchema,
    ),
    400: errorResponse("Invalid T3 Code thread link data"),
    403: errorResponse("No permission to update the task"),
    404: errorResponse("Task not found"),
  },
});

const updateTaskLinkRoute = createRoute({
  method: "patch",
  path: "/task/{taskId}/links/{linkId}",
  operationId: "updateTaskT3CodeLink",
  tags: ["T3 Code"],
  summary: "Update a linked T3 Code thread",
  description:
    "Update T3 Code thread status, summary, or agent metadata and optionally synchronize the Nook task status according to project status mappings.",
  middleware: updateTask,
  request: {
    params: taskLinkParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateT3CodeTaskLinkBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated T3 Code thread link and optional synced Nook status",
      t3CodeTaskLinkMutationResponseSchema,
    ),
    400: errorResponse("Invalid update payload"),
    403: errorResponse("No permission to update the task"),
    404: errorResponse("Task or T3 Code thread link not found"),
  },
});

const deleteTaskLinkRoute = createRoute({
  method: "delete",
  path: "/task/{taskId}/links/{linkId}",
  operationId: "deleteTaskT3CodeLink",
  tags: ["T3 Code"],
  summary: "Unlink a T3 Code thread from a task",
  middleware: updateTask,
  request: { params: taskLinkParam },
  responses: {
    200: jsonResponse("Removed T3 Code thread link", t3CodeDeletedLinkSchema),
    403: errorResponse("No permission to update the task"),
    404: errorResponse("Task or T3 Code thread link not found"),
  },
});

const t3CodeIntegration = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getWorkspaceLinksRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { machine, limit } = c.req.valid("query");
    return c.json(
      await getWorkspaceT3CodeLinks({
        workspaceId,
        userId: c.get("userId"),
        machine,
        limit,
      }),
      200,
    );
  })
  .openapi(getProjectIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(await getT3CodeIntegration(projectId), 200);
  })
  .openapi(createProjectIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(
      await createT3CodeIntegration({ projectId, body: c.req.valid("json") }),
      200,
    );
  })
  .openapi(updateProjectIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(
      await updateT3CodeIntegration({ projectId, body: c.req.valid("json") }),
      200,
    );
  })
  .openapi(deleteProjectIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(await deleteT3CodeIntegration(projectId), 200);
  })
  .openapi(getTaskLinksRoute, async (c) => {
    const { taskId } = c.req.valid("param");
    return c.json(await getTaskT3CodeLinks(taskId), 200);
  })
  .openapi(createTaskLinkRoute, async (c) => {
    const { taskId } = c.req.valid("param");
    return c.json(
      await createOrUpdateTaskT3CodeLink({
        taskId,
        body: c.req.valid("json"),
        userId: c.get("userId"),
        apiKeyMachineName: c.get("apiKey")?.machineName ?? null,
      }),
      200,
    );
  })
  .openapi(updateTaskLinkRoute, async (c) => {
    const { taskId, linkId } = c.req.valid("param");
    return c.json(
      await updateTaskT3CodeLink({
        taskId,
        linkId,
        body: c.req.valid("json"),
        userId: c.get("userId"),
        apiKeyMachineName: c.get("apiKey")?.machineName ?? null,
      }),
      200,
    );
  })
  .openapi(deleteTaskLinkRoute, async (c) => {
    const { taskId, linkId } = c.req.valid("param");
    return c.json(
      await deleteTaskT3CodeLink({
        taskId,
        linkId,
        userId: c.get("userId"),
      }),
      200,
    );
  });

export default t3CodeIntegration;

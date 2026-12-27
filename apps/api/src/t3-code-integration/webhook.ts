import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import {
  integrationTable,
  projectTable,
  t3CodeTaskLinkTable,
  taskTable,
} from "../database/schema";
import { activeIntegrationCondition } from "../plugins/active-integration-condition";
import { parseStoredT3CodeConfig } from "../plugins/t3-code/config";
import { verifyT3CodeWebhookAuth } from "../plugins/t3-code/verify-signature";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { t3CodeWebhookResultSchema } from "./response";
import { integrationIdParam, t3CodeWebhookPayloadSchema } from "./schema";
import {
  createOrUpdateTaskT3CodeLink,
  updateTaskT3CodeLink,
} from "./controllers/task-links";

const t3CodeWebhookRoute = createRoute({
  method: "post",
  path: "/webhook/{integrationId}",
  operationId: "receiveT3CodeWebhook",
  tags: ["T3 Code"],
  summary: "Receive a T3 Code thread status sync webhook",
  description:
    "Authenticate with X-T3-Code-Signature-256 (sha256=<hex> HMAC over raw bytes) or Authorization: Bearer <syncSecret>. Updates linked tasks for the thread and optionally creates a new link when taskId is provided.",
  security: [],
  middleware: [boundedRequestBody(1_048_576)],
  request: { params: integrationIdParam },
  responses: {
    200: jsonResponse("Webhook processed", t3CodeWebhookResultSchema),
    400: errorResponse("Invalid webhook payload"),
    401: errorResponse("Missing or invalid webhook credentials"),
    403: errorResponse("Task does not belong to this project integration"),
    404: errorResponse("Active T3 Code integration not found"),
    408: errorResponse("Request body timed out"),
    413: errorResponse("Request body exceeds one MiB"),
  },
});

export const t3CodeWebhook = apiRouter().openapi(
  t3CodeWebhookRoute,
  async (c) => {
    const { integrationId } = c.req.valid("param");

    const integration = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.id, integrationId),
        eq(integrationTable.type, "t3-code"),
        activeIntegrationCondition(),
      ),
    });

    if (!integration) {
      throw new HTTPException(404, {
        message: "Active T3 Code integration not found",
      });
    }

    const config = parseStoredT3CodeConfig(integration.config);
    const rawBody = new Uint8Array(await c.req.arrayBuffer());

    const authorized = verifyT3CodeWebhookAuth({
      rawBody,
      secret: config.syncSecret,
      signatureHeader: c.req.header("x-t3-code-signature-256"),
      authorizationHeader: c.req.header("authorization"),
    });

    if (!authorized) {
      throw new HTTPException(401, {
        message: "Invalid T3 Code webhook credentials",
      });
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(new TextDecoder().decode(rawBody)) as unknown;
    } catch {
      throw new HTTPException(400, {
        message: "Invalid T3 Code webhook JSON",
      });
    }

    const parsed = t3CodeWebhookPayloadSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new HTTPException(400, {
        message: parsed.error.issues.map((issue) => issue.message).join(", "),
      });
    }

    const payload = parsed.data;

    if (payload.t3ProjectId && payload.t3ProjectId !== config.t3ProjectId) {
      return c.json(
        { status: "skipped" as const, updatedLinks: 0, syncedTaskIds: [] },
        200,
      );
    }

    const existingLinks = await db
      .select()
      .from(t3CodeTaskLinkTable)
      .where(
        and(
          eq(t3CodeTaskLinkTable.projectId, integration.projectId),
          eq(t3CodeTaskLinkTable.t3ThreadId, payload.t3ThreadId),
        ),
      );

    const syncedTaskIds = new Set<string>();
    let updatedLinks = 0;

    if (existingLinks.length > 0) {
      for (const link of existingLinks) {
        const result = await updateTaskT3CodeLink({
          taskId: link.taskId,
          linkId: link.id,
          body: {
            t3Status: payload.t3Status,
            ...(payload.settled !== undefined
              ? { settled: payload.settled }
              : {}),
            ...(payload.t3ThreadTitle !== undefined
              ? { t3ThreadTitle: payload.t3ThreadTitle }
              : {}),
            ...(payload.t3ThreadUrl !== undefined
              ? { t3ThreadUrl: payload.t3ThreadUrl }
              : {}),
            ...(payload.machineName !== undefined
              ? { machineName: payload.machineName }
              : {}),
            ...(payload.statusSummary !== undefined
              ? { statusSummary: payload.statusSummary }
              : {}),
            ...(payload.latestRunId !== undefined
              ? { latestRunId: payload.latestRunId }
              : {}),
            ...(payload.nookAgentId !== undefined
              ? { nookAgentId: payload.nookAgentId }
              : {}),
            ...(payload.nookAgentName !== undefined
              ? { nookAgentName: payload.nookAgentName }
              : {}),
            ...(payload.providerInstanceId !== undefined
              ? { providerInstanceId: payload.providerInstanceId }
              : {}),
            ...(payload.model !== undefined ? { model: payload.model } : {}),
            ...(payload.runtimeMode !== undefined
              ? { runtimeMode: payload.runtimeMode }
              : {}),
            ...(payload.interactionMode !== undefined
              ? { interactionMode: payload.interactionMode }
              : {}),
            syncTaskStatus: config.autoSyncStatus,
            ...(payload.syncTaskAssignee !== undefined
              ? { syncTaskAssignee: payload.syncTaskAssignee }
              : {}),
          },
        });
        updatedLinks += 1;
        if (result.taskStatusSyncedTo || result.taskAssigneeSyncedTo) {
          syncedTaskIds.add(link.taskId);
        }
      }

      return c.json(
        {
          status: "processed" as const,
          updatedLinks,
          syncedTaskIds: [...syncedTaskIds],
        },
        200,
      );
    }

    if (!payload.taskId) {
      return c.json(
        { status: "skipped" as const, updatedLinks: 0, syncedTaskIds: [] },
        200,
      );
    }

    const [task] = await db
      .select({
        id: taskTable.id,
        projectId: taskTable.projectId,
        workspaceId: projectTable.workspaceId,
      })
      .from(taskTable)
      .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
      .where(eq(taskTable.id, payload.taskId))
      .limit(1);

    if (!task || task.projectId !== integration.projectId) {
      throw new HTTPException(403, {
        message: "Task does not belong to this project integration",
      });
    }

    const created = await createOrUpdateTaskT3CodeLink({
      taskId: task.id,
      body: {
        t3ThreadId: payload.t3ThreadId,
        t3ThreadTitle: payload.t3ThreadTitle,
        t3ThreadUrl: payload.t3ThreadUrl,
        t3ProjectId: payload.t3ProjectId ?? config.t3ProjectId,
        environmentId: payload.environmentId ?? config.environmentId,
        ...(payload.machineName !== undefined
          ? { machineName: payload.machineName }
          : {}),
        t3Status: payload.t3Status,
        ...(payload.settled !== undefined ? { settled: payload.settled } : {}),
        statusSummary: payload.statusSummary ?? undefined,
        latestRunId: payload.latestRunId ?? undefined,
        nookAgentId: payload.nookAgentId,
        nookAgentName: payload.nookAgentName,
        providerInstanceId: payload.providerInstanceId,
        model: payload.model,
        runtimeMode: payload.runtimeMode,
        interactionMode: payload.interactionMode,
        syncTaskStatus: config.autoSyncStatus,
        ...(payload.syncTaskAssignee !== undefined
          ? { syncTaskAssignee: payload.syncTaskAssignee }
          : {}),
      },
    });

    return c.json(
      {
        status: "processed" as const,
        updatedLinks: 1,
        syncedTaskIds:
          created.taskStatusSyncedTo || created.taskAssigneeSyncedTo
            ? [task.id]
            : [],
      },
      200,
    );
  },
);

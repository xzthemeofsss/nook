import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  assetTable,
  projectTable,
  taskTable,
  workspaceTable,
} from "../../database/schema";
import { describeStorageError } from "../../storage/describe-storage-error";
import {
  deleteS3Object,
  isImageContentType,
  isStorageConfigured,
  putTaskAssetObject,
  validateTaskAssetUploadInput,
} from "../../storage/s3";

type UploadSurface = "description" | "comment";

type DirectUploadResult = {
  id: string;
  url: string;
};

function formatAssetUrl(apiBaseUrl: string, id: string): string {
  const normalizedBase = apiBaseUrl.replace(/\/+$/, "");
  return `${normalizedBase}/asset/${id}`;
}

async function readAndValidateUploadFile(file: File): Promise<{
  body: Uint8Array;
  contentType: string;
  filename: string;
}> {
  const body = new Uint8Array(await file.arrayBuffer());
  const contentType = file.type?.trim() || "application/octet-stream";
  const filename = file.name?.trim() || "file";

  try {
    validateTaskAssetUploadInput(contentType, body.byteLength);
  } catch (error) {
    throw new HTTPException(400, {
      message:
        error instanceof Error ? error.message : "Invalid upload request",
    });
  }

  return { body, contentType, filename };
}

async function putObjectOrThrow503(
  params: Parameters<typeof putTaskAssetObject>[0],
) {
  if (!isStorageConfigured()) {
    throw new HTTPException(503, {
      message: "Image uploads are not configured",
    });
  }

  try {
    return await putTaskAssetObject(params);
  } catch (error) {
    console.error("Failed to upload task asset:", describeStorageError(error));
    throw new HTTPException(503, {
      message: "Failed to upload file to storage.",
    });
  }
}

export async function uploadTaskAssetDirect({
  taskId,
  userId,
  surface,
  file,
  apiBaseUrl = "/api",
}: {
  taskId: string;
  userId: string;
  surface: UploadSurface;
  file: File;
  apiBaseUrl?: string;
}): Promise<DirectUploadResult> {
  const [taskContext] = await db
    .select({
      taskId: taskTable.id,
      projectId: taskTable.projectId,
      workspaceId: workspaceTable.id,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
    .innerJoin(workspaceTable, eq(projectTable.workspaceId, workspaceTable.id))
    .where(eq(taskTable.id, taskId))
    .limit(1);

  if (!taskContext) {
    throw new HTTPException(404, { message: "Task not found" });
  }

  const { body, contentType, filename } = await readAndValidateUploadFile(file);

  const uploaded = await putObjectOrThrow503({
    workspaceId: taskContext.workspaceId,
    projectId: taskContext.projectId,
    taskId: taskContext.taskId,
    surface,
    filename,
    contentType,
    body,
    size: body.byteLength,
  });

  let saved: { id: string } | undefined;
  try {
    const [asset] = await db
      .insert(assetTable)
      .values({
        workspaceId: taskContext.workspaceId,
        projectId: taskContext.projectId,
        taskId: taskContext.taskId,
        objectKey: uploaded.key,
        filename,
        mimeType: uploaded.contentType,
        size: uploaded.size,
        kind: isImageContentType(uploaded.contentType) ? "image" : "attachment",
        surface,
        createdBy: userId || null,
      })
      .returning({ id: assetTable.id });
    saved = asset;
  } catch (error) {
    await deleteS3Object(uploaded.key).catch(() => {});
    throw error;
  }

  if (!saved) {
    await deleteS3Object(uploaded.key).catch(() => {});
    throw new HTTPException(500, { message: "Failed to save asset" });
  }

  return {
    id: saved.id,
    url: formatAssetUrl(apiBaseUrl, saved.id),
  };
}

export async function uploadDraftAssetDirect({
  projectId,
  userId,
  file,
  apiBaseUrl = "/api",
}: {
  projectId: string;
  userId: string;
  file: File;
  apiBaseUrl?: string;
}): Promise<DirectUploadResult> {
  const project = await db.query.projectTable.findFirst({
    where: eq(projectTable.id, projectId),
  });

  if (!project) {
    throw new HTTPException(404, { message: "Project not found" });
  }

  const { body, contentType, filename } = await readAndValidateUploadFile(file);

  const uploaded = await putObjectOrThrow503({
    workspaceId: project.workspaceId,
    projectId,
    taskId: `draft-${userId}`,
    surface: "description",
    filename,
    contentType,
    body,
    size: body.byteLength,
  });

  let saved: { id: string } | undefined;
  try {
    const [asset] = await db
      .insert(assetTable)
      .values({
        workspaceId: project.workspaceId,
        projectId,
        taskId: null,
        objectKey: uploaded.key,
        filename,
        mimeType: uploaded.contentType,
        size: uploaded.size,
        kind: isImageContentType(uploaded.contentType) ? "image" : "attachment",
        surface: "draft",
        createdBy: userId,
      })
      .returning({ id: assetTable.id });
    saved = asset;
  } catch (error) {
    await deleteS3Object(uploaded.key).catch(() => {});
    throw error;
  }

  if (!saved) {
    await deleteS3Object(uploaded.key).catch(() => {});
    throw new HTTPException(500, { message: "Failed to save asset" });
  }

  return {
    id: saved.id,
    url: formatAssetUrl(apiBaseUrl, saved.id),
  };
}

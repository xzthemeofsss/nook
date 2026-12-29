import { client, resolveApiBaseUrl } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import { i18n } from "@/lib/i18n";
import { prepareUploadImage } from "@/lib/prepare-upload-image";
import { getImageAltText, isSupportedImageFile } from "@/lib/upload-task-image";

function shouldFallbackFromDirectUpload(status: number | undefined) {
  return status === 404 || status === 405 || status === 501;
}

async function tryDirectDraftUpload(
  projectId: string,
  file: File,
): Promise<{ id: string; url: string } | null> {
  const apiUrl = resolveApiBaseUrl(import.meta.env.VITE_API_URL);
  const formData = new FormData();
  formData.append("file", file, file.name || "file");

  const response = await fetch(
    `${apiUrl}/task/draft-upload/${encodeURIComponent(projectId)}/direct`,
    {
      method: "POST",
      body: formData,
      credentials: "include",
    },
  );

  if (shouldFallbackFromDirectUpload(response.status)) {
    return null;
  }

  if (!response.ok) {
    if (typeof response.text === "function") {
      throw await HttpError.fromResponse(response);
    }
    throw new Error(i18n.t("activity:comment.editor.failedToUploadFile"));
  }

  if (typeof response.json !== "function") {
    return null;
  }

  const payload = (await response.json().catch(() => null)) as unknown;
  if (
    payload &&
    typeof payload === "object" &&
    "id" in payload &&
    "url" in payload &&
    typeof payload.id === "string" &&
    typeof payload.url === "string" &&
    payload.id.length > 0 &&
    payload.url.length > 0
  ) {
    return { id: payload.id, url: payload.url };
  }

  return null;
}

export async function uploadDraftAsset(projectId: string, file: File) {
  const preparedFile = await prepareUploadImage(file);
  const json = {
    filename: preparedFile.name || "file",
    contentType: preparedFile.type || "application/octet-stream",
    size: preparedFile.size,
    surface: "description" as const,
  };

  const directAsset = await tryDirectDraftUpload(projectId, preparedFile);
  if (directAsset) {
    return {
      id: directAsset.id,
      url: directAsset.url,
      alt: getImageAltText(preparedFile.name),
      filename: json.filename,
      kind: isSupportedImageFile(preparedFile)
        ? ("image" as const)
        : ("attachment" as const),
      mimeType: json.contentType,
      size: preparedFile.size,
    };
  }

  const response = await client.task["draft-upload"][":projectId"].$post({
    param: { projectId },
    json,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  const upload = await response.json();
  const stored = await fetch(upload.uploadUrl, {
    method: "PUT",
    headers: upload.headers,
    body: preparedFile,
  });
  if (!stored.ok)
    throw new Error(i18n.t("activity:comment.editor.failedToUploadFile"));
  const finalized = await client.task["draft-upload"][
    ":projectId"
  ].finalize.$post({
    param: { projectId },
    json: { ...json, key: upload.key },
  });
  if (!finalized.ok) throw await HttpError.fromResponse(finalized);
  const asset = await finalized.json();
  return {
    id: asset.id,
    url: asset.url,
    alt: getImageAltText(preparedFile.name),
    filename: json.filename,
    kind: isSupportedImageFile(preparedFile)
      ? ("image" as const)
      : ("attachment" as const),
    mimeType: json.contentType,
    size: preparedFile.size,
  };
}

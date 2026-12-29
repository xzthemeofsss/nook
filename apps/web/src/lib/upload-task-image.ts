import { resolveApiBaseUrl } from "@kaneo/libs";
import createImageUpload, {
  finalizeImageUpload,
} from "@/fetchers/task/create-image-upload";
import { HttpError } from "@/lib/http-error";
import { prepareUploadImage } from "@/lib/prepare-upload-image";

const allowedImageMimeTypes = new Set([
  "image/apng",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

type UploadSurface = "description" | "comment";

export function isSupportedImageFile(file: File) {
  return allowedImageMimeTypes.has(file.type.toLowerCase());
}

export function isSupportedTaskAsset(file: File) {
  return file.size > 0;
}

export function getImageAltText(filename: string) {
  return filename
    .replace(/\.[^/.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();
}

function shouldFallbackFromDirectUpload(status: number | undefined) {
  return status === 404 || status === 405 || status === 501;
}

async function tryDirectTaskImageUpload({
  taskId,
  surface,
  file,
}: {
  taskId: string;
  surface: UploadSurface;
  file: File;
}): Promise<{ url: string } | null> {
  const apiUrl = resolveApiBaseUrl(import.meta.env.VITE_API_URL);
  const formData = new FormData();
  formData.append("file", file, file.name || "image");
  formData.append("surface", surface);

  const response = await fetch(
    `${apiUrl}/task/image-upload/${encodeURIComponent(taskId)}/direct`,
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
    throw new Error("Failed to upload file to storage.");
  }

  if (typeof response.json !== "function") {
    return null;
  }

  const payload = (await response.json().catch(() => null)) as unknown;
  if (
    payload &&
    typeof payload === "object" &&
    "url" in payload &&
    typeof payload.url === "string" &&
    payload.url.length > 0
  ) {
    return { url: payload.url };
  }

  return null;
}

export async function uploadTaskImage({
  taskId,
  surface,
  file,
}: {
  taskId: string;
  surface: UploadSurface;
  file: File;
}) {
  if (!isSupportedImageFile(file)) {
    if (!isSupportedTaskAsset(file)) {
      throw new Error("Only non-empty file uploads are supported.");
    }
  }

  const preparedFile = await prepareUploadImage(file);
  const contentType = preparedFile.type || "application/octet-stream";

  const directAsset = await tryDirectTaskImageUpload({
    taskId,
    surface,
    file: preparedFile,
  });

  if (directAsset) {
    return {
      url: directAsset.url,
      alt: getImageAltText(preparedFile.name || "image"),
      filename: preparedFile.name || "file",
      kind: isSupportedImageFile(preparedFile) ? "image" : "attachment",
      mimeType: contentType,
      size: preparedFile.size,
    };
  }

  const upload = await createImageUpload({
    taskId,
    filename: preparedFile.name || "image",
    contentType,
    size: preparedFile.size,
    surface,
  });

  const response = await fetch(upload.uploadUrl, {
    method: "PUT",
    headers: upload.headers,
    body: preparedFile,
  });

  if (!response.ok) {
    throw new Error("Failed to upload file to storage.");
  }

  const asset = await finalizeImageUpload({
    taskId,
    key: upload.key,
    filename: preparedFile.name || "image",
    contentType,
    size: preparedFile.size,
    surface,
  });

  return {
    url: asset.url,
    alt: getImageAltText(preparedFile.name || "image"),
    filename: preparedFile.name || "file",
    kind: isSupportedImageFile(preparedFile) ? "image" : "attachment",
    mimeType: contentType,
    size: preparedFile.size,
  };
}

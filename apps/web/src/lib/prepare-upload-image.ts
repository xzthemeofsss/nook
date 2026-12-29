const DEFAULT_MAX_EDGE = 2048;
const DEFAULT_MIN_BYTES_TO_COMPRESS = 48 * 1024;
const DEFAULT_QUALITY = 0.85;
const MIN_SAVINGS_RATIO = 0.9;

const NON_COMPRESSIBLE_IMAGE_TYPES = new Set([
  "image/gif",
  "image/apng",
  "image/svg+xml",
]);

export type PrepareUploadImageOptions = {
  maxEdge?: number;
  minBytesToCompress?: number;
  quality?: number;
};

export function computeTargetDimensions(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const longestEdge = Math.max(width, height);
  if (longestEdge <= maxEdge || maxEdge <= 0) {
    return { width, height };
  }
  const scale = maxEdge / longestEdge;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function isCompressibleRasterImage(file: File): boolean {
  const type = file.type.toLowerCase();
  if (!type.startsWith("image/")) {
    return false;
  }
  return !NON_COMPRESSIBLE_IMAGE_TYPES.has(type);
}

function hasCanvasEncoder(): boolean {
  if (typeof OffscreenCanvas === "function") {
    return true;
  }
  return (
    typeof document !== "undefined" &&
    typeof document.createElement === "function"
  );
}

function replaceExtensionWithWebp(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed) {
    return "image.webp";
  }
  if (/\.[^/.]+$/.test(trimmed)) {
    return trimmed.replace(/\.[^/.]+$/, ".webp");
  }
  return `${trimmed}.webp`;
}

async function encodeBitmapToWebp(
  bitmap: ImageBitmap,
  targetWidth: number,
  targetHeight: number,
  quality: number,
): Promise<Blob | null> {
  if (typeof OffscreenCanvas === "function") {
    const canvas = new OffscreenCanvas(targetWidth, targetHeight);
    const context = canvas.getContext("2d");
    if (context && typeof canvas.convertToBlob === "function") {
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
      return canvas.convertToBlob({ type: "image/webp", quality });
    }
  }

  if (
    typeof document !== "undefined" &&
    typeof document.createElement === "function"
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext("2d");
    if (!context || typeof canvas.toBlob !== "function") {
      return null;
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    return new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/webp", quality);
    });
  }

  return null;
}

export async function prepareUploadImage(
  file: File,
  options: PrepareUploadImageOptions = {},
): Promise<File> {
  const maxEdge = options.maxEdge ?? DEFAULT_MAX_EDGE;
  const minBytesToCompress =
    options.minBytesToCompress ?? DEFAULT_MIN_BYTES_TO_COMPRESS;
  const quality = options.quality ?? DEFAULT_QUALITY;

  if (!isCompressibleRasterImage(file)) {
    return file;
  }

  if (file.size <= minBytesToCompress) {
    return file;
  }

  if (typeof createImageBitmap !== "function" || !hasCanvasEncoder()) {
    return file;
  }

  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    if (bitmap.width <= 0 || bitmap.height <= 0) {
      return file;
    }

    const { width, height } = computeTargetDimensions(
      bitmap.width,
      bitmap.height,
      maxEdge,
    );

    const blob = await encodeBitmapToWebp(bitmap, width, height, quality);
    if (
      !blob ||
      blob.type !== "image/webp" ||
      blob.size <= 0 ||
      blob.size >= file.size * MIN_SAVINGS_RATIO
    ) {
      return file;
    }

    return new File([blob], replaceExtensionWithWebp(file.name), {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

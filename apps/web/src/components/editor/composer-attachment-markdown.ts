export type ComposerAttachmentStatus =
  | { kind: "uploading" }
  | { kind: "ready"; url: string; assetId?: string }
  | { kind: "failed"; message: string };

export type ComposerAttachmentItem = {
  id: string;
  file?: File;
  filename: string;
  alt: string;
  mimeType: string;
  size: number;
  mediaKind: "image" | "attachment";
  previewUrl?: string;
  status: ComposerAttachmentStatus;
};

const COMPOSER_IMAGE_MIME_TYPES = new Set([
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

export function isComposerImageFile(file: Pick<File, "type">): boolean {
  return COMPOSER_IMAGE_MIME_TYPES.has(file.type.toLowerCase());
}

export function getAttachmentAltText(filename: string): string {
  return (
    filename
      .replace(/\.[^/.]+$/, "")
      .replace(/[-_]+/g, " ")
      .trim() || filename
  );
}

function escapeMarkdownLabel(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/([\\[\]])/g, "\\$1");
}

function escapeMarkdownUrl(url: string): string {
  return url.replace(/\s/g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29");
}

export function formatAttachmentMarkdown(
  item: ComposerAttachmentItem,
): string | null {
  if (item.status.kind !== "ready") {
    return null;
  }

  const url = escapeMarkdownUrl(item.status.url);
  if (item.mediaKind === "image") {
    const alt = escapeMarkdownLabel(item.alt || item.filename);
    return `![${alt}](${url})`;
  }

  const filename = escapeMarkdownLabel(item.filename);
  return `[${filename}](${url})`;
}

export function combineComposerMarkdown(
  bodyMarkdown: string,
  attachments: readonly ComposerAttachmentItem[],
): string {
  const readyMarkdown = attachments
    .map(formatAttachmentMarkdown)
    .filter((entry): entry is string => entry !== null);

  if (readyMarkdown.length === 0) {
    return bodyMarkdown;
  }

  const attachmentsBlock = readyMarkdown.join("\n\n");
  if (!bodyMarkdown.trim()) {
    return attachmentsBlock;
  }

  return `${bodyMarkdown.replace(/\s+$/, "")}\n\n${attachmentsBlock}`;
}

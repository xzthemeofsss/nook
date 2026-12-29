import { FileText, Loader2, RotateCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type {
  ComposerAttachmentItem,
  ComposerAttachmentStatus,
} from "./composer-attachment-markdown";

export type { ComposerAttachmentItem, ComposerAttachmentStatus };

type ComposerAttachmentStripProps = {
  items: readonly ComposerAttachmentItem[];
  onRemove: (id: string) => void;
  onRetry?: (id: string) => void;
  onPreview?: (src: string, alt: string) => void;
  className?: string;
};

export function ComposerAttachmentStrip({
  items,
  onRemove,
  onRetry,
  onPreview,
  className,
}: ComposerAttachmentStripProps) {
  const { t } = useTranslation();

  if (items.length === 0) {
    return null;
  }

  const imageItems = items.filter((item) => item.mediaKind === "image");
  const fileItems = items.filter((item) => item.mediaKind === "attachment");
  const uploadingLabel = t("activity:comment.editor.uploading", {
    defaultValue: "Uploading...",
  });
  const retryLabel = t("activity:comment.editor.retryUpload", {
    defaultValue: "Retry upload",
  });
  const removeLabel = t("activity:comment.editor.removeAttachment", {
    defaultValue: "Remove attachment",
  });

  return (
    <div
      className={cn("flex flex-col", className)}
      data-slot="composer-attachment-strip"
    >
      {imageItems.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {imageItems.map((item) => {
            const previewSrc =
              item.previewUrl ||
              (item.status.kind === "ready" ? item.status.url : "");
            const previewAlt = item.alt || item.filename;
            const isFailed = item.status.kind === "failed";

            return (
              <div
                key={item.id}
                data-attachment-id={item.id}
                data-attachment-status={item.status.kind}
                className={cn(
                  "group/attachment relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted/30",
                  isFailed && "border-destructive/60",
                )}
              >
                <button
                  type="button"
                  className="h-full w-full cursor-zoom-in"
                  disabled={!previewSrc}
                  onClick={() => {
                    if (previewSrc) {
                      onPreview?.(previewSrc, previewAlt);
                    }
                  }}
                >
                  {previewSrc ? (
                    <img
                      src={previewSrc}
                      alt={previewAlt}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </button>

                {item.status.kind === "uploading" && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-background/85 px-1 py-0.5 text-[10px] leading-tight text-foreground">
                    <Loader2
                      className="size-2.5 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                    <span className="truncate">{uploadingLabel}</span>
                  </span>
                )}

                {item.status.kind === "failed" && (
                  <button
                    type="button"
                    onClick={() => onRetry?.(item.id)}
                    aria-label={retryLabel}
                    title={item.status.message}
                    className="absolute bottom-1 left-1 inline-flex size-5 cursor-pointer items-center justify-center rounded-full bg-background/90 text-destructive shadow-xs transition-colors hover:bg-background"
                  >
                    <RotateCw className="size-3" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={removeLabel}
                  className="absolute top-1 right-1 inline-flex size-4.5 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white transition-opacity hover:bg-black/80"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {fileItems.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {fileItems.map((item) => {
            const isFailed = item.status.kind === "failed";
            return (
              <div
                key={item.id}
                data-attachment-id={item.id}
                data-attachment-status={item.status.kind}
                className={cn(
                  "inline-flex max-w-52 items-center gap-1.5 rounded-lg border border-border/80 bg-muted/35 px-2 py-1 text-xs text-foreground",
                  isFailed && "border-destructive/60",
                )}
              >
                <FileText
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="truncate">{item.filename}</span>
                {item.status.kind === "uploading" && (
                  <Loader2
                    className="size-3 shrink-0 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                {item.status.kind === "failed" && (
                  <button
                    type="button"
                    onClick={() => onRetry?.(item.id)}
                    aria-label={retryLabel}
                    title={item.status.message}
                    className="inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <RotateCw className="size-3" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={removeLabel}
                  className="inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

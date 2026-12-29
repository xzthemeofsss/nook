import { KaneoImage, parseWidth } from "@kaneo/editor";
import type { NodeViewProps } from "@tiptap/react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditorState,
} from "@tiptap/react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";
import { RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

const MIN_WIDTH = 80;
const RESIZE_STEP = 16;

const SIZE_PRESETS = [
  {
    key: "small",
    label: "tasks:detail.editor.image.small",
    shortLabel: "tasks:detail.editor.image.smallShort",
    shortDefault: "S",
    fraction: 0.25,
  },
  {
    key: "medium",
    label: "tasks:detail.editor.image.medium",
    shortLabel: "tasks:detail.editor.image.mediumShort",
    shortDefault: "M",
    fraction: 0.5,
  },
  {
    key: "large",
    label: "tasks:detail.editor.image.large",
    shortLabel: "tasks:detail.editor.image.largeShort",
    shortDefault: "L",
    fraction: 1,
  },
] as const;

function ResizableImageNodeView({
  editor,
  node,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const { t } = useTranslation();
  const imageRef = useRef<HTMLImageElement>(null);
  const [isResizing, setIsResizing] = useState(false);
  // Width previewed mid-drag. Committing on every `pointermove` would run a
  // ProseMirror transaction — and the full-document markdown re-serialization in
  // `TaskDescription.onUpdate` — at pointer-event frequency.
  const [draftWidth, setDraftWidth] = useState<number | null>(null);
  const draftWidthRef = useRef<number | null>(null);
  const width = draftWidth ?? parseWidth(node.attrs.width);
  const isEditable = useEditorState({
    editor,
    selector: ({ editor }) => editor.isEditable,
  });

  const maxWidth = () => editor.view.dom.clientWidth || MIN_WIDTH;

  const clamp = (value: number) =>
    Math.round(Math.min(Math.max(value, MIN_WIDTH), maxWidth()));

  const handleResizeStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isEditable) return;
    event.preventDefault();

    const startX = event.clientX;
    const startWidth = imageRef.current?.getBoundingClientRect().width ?? 0;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    setIsResizing(true);

    const handleMove = (moveEvent: PointerEvent) => {
      const next = clamp(startWidth + moveEvent.clientX - startX);
      draftWidthRef.current = next;
      setDraftWidth(next);
    };

    const handleEnd = () => {
      handle.releasePointerCapture(event.pointerId);
      handle.removeEventListener("pointermove", handleMove);
      handle.removeEventListener("pointerup", handleEnd);
      handle.removeEventListener("pointercancel", handleEnd);
      setIsResizing(false);

      // One transaction per gesture, so a single undo reverses the whole drag.
      const resizedTo = draftWidthRef.current;
      draftWidthRef.current = null;
      setDraftWidth(null);
      if (resizedTo !== null) updateAttributes({ width: resizedTo });
    };

    handle.addEventListener("pointermove", handleMove);
    handle.addEventListener("pointerup", handleEnd);
    handle.addEventListener("pointercancel", handleEnd);
  };

  const handleResizeKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
  ) => {
    if (!isEditable) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();

    const current =
      width ??
      Math.round(imageRef.current?.getBoundingClientRect().width ?? MIN_WIDTH);
    const step = event.shiftKey ? RESIZE_STEP * 4 : RESIZE_STEP;

    updateAttributes({
      width: clamp(current + (event.key === "ArrowLeft" ? -step : step)),
    });
  };

  return (
    <NodeViewWrapper
      as="span"
      className="kaneo-resizable-image"
      data-resized={width ? "true" : "false"}
    >
      <img
        ref={imageRef}
        src={node.attrs.src}
        alt={node.attrs.alt || ""}
        title={node.attrs.title || undefined}
        width={width ?? undefined}
        // The stylesheet sets `width: auto` on editor images, so the width
        // attribute alone would not survive into the rendered size.
        style={width ? { width: `${width}px` } : undefined}
        loading="lazy"
        className="kaneo-editor-image"
      />

      {isEditable && (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- prevents control clicks from bubbling to the image preview handler
        <span
          className="kaneo-resizable-image-controls"
          contentEditable={false}
          onClick={(event) => event.stopPropagation()}
        >
          {SIZE_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              aria-label={t(preset.label)}
              title={t(preset.label)}
              onClick={() =>
                updateAttributes({ width: clamp(maxWidth() * preset.fraction) })
              }
            >
              {t(preset.shortLabel, { defaultValue: preset.shortDefault })}
            </button>
          ))}
          <button
            type="button"
            disabled={!width}
            aria-label={t("tasks:detail.editor.image.reset")}
            title={t("tasks:detail.editor.image.reset")}
            onClick={() => updateAttributes({ width: null })}
          >
            <RotateCcw className="size-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-action="delete"
            aria-label={t("tasks:detail.editor.image.delete")}
            title={t("tasks:detail.editor.image.delete")}
            onClick={() => deleteNode()}
          >
            <X className="size-3" aria-hidden="true" />
          </button>
        </span>
      )}

      {isEditable && (
        <button
          type="button"
          aria-label={t("tasks:detail.editor.image.resizeHandle")}
          className={cn(
            "kaneo-resizable-image-handle",
            isResizing && "kaneo-resizable-image-handle-active",
          )}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={handleResizeStart}
          onKeyDown={handleResizeKeyDown}
        />
      )}
    </NodeViewWrapper>
  );
}

export const ResizableImage = KaneoImage.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageNodeView);
  },
});

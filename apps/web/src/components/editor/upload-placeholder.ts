import { type Editor, Extension } from "@tiptap/core";
import { type EditorState, Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const PREVIEWABLE_IMAGE_MIME_TYPES = new Set([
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

export type UploadPlaceholderMeta =
  | {
      type: "add";
      id: string;
      pos: number;
      filename: string;
      previewUrl?: string;
    }
  | {
      type: "remove";
      id: string;
    };

type PlaceholderSpec = {
  id: string;
  side: number;
};

export const uploadPlaceholderPluginKey = new PluginKey<DecorationSet>(
  "kaneo-upload-placeholder",
);

let nextPlaceholderSequence = 0;

export function createUploadPlaceholderId(): string {
  nextPlaceholderSequence += 1;
  return `kaneo-upload-${nextPlaceholderSequence}`;
}

export function createUploadPreviewUrl(file: File): string | undefined {
  if (!PREVIEWABLE_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return undefined;
  }
  if (typeof URL.createObjectURL !== "function") {
    return undefined;
  }
  return URL.createObjectURL(file);
}

function createPlaceholderWidget(
  meta: Extract<UploadPlaceholderMeta, { type: "add" }>,
): HTMLElement {
  const container = document.createElement("span");
  container.contentEditable = "false";
  container.setAttribute("contenteditable", "false");
  container.dataset.uploadPlaceholderId = meta.id;

  const spinner = document.createElement("span");
  spinner.className = "kaneo-upload-placeholder-spinner";
  spinner.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.className = "kaneo-upload-placeholder-label";
  label.textContent = meta.filename;

  if (meta.previewUrl) {
    container.className = "kaneo-upload-placeholder is-image";

    const preview = document.createElement("img");
    preview.className = "kaneo-upload-placeholder-preview";
    preview.src = meta.previewUrl;
    preview.alt = meta.filename;

    const badge = document.createElement("span");
    badge.className = "kaneo-upload-placeholder-badge";
    badge.append(spinner, label);

    container.append(preview, badge);
    return container;
  }

  container.className = "kaneo-upload-placeholder is-file";
  container.append(spinner, label);
  return container;
}

export const UploadPlaceholder = Extension.create({
  name: "uploadPlaceholder",

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: uploadPlaceholderPluginKey,
        state: {
          init() {
            return DecorationSet.empty;
          },
          apply(tr, set) {
            const mapped = set.map(tr.mapping, tr.doc);
            const meta = tr.getMeta(uploadPlaceholderPluginKey) as
              | UploadPlaceholderMeta
              | undefined;
            if (!meta) return mapped;

            switch (meta.type) {
              case "add": {
                const pos = Math.max(
                  0,
                  Math.min(meta.pos, tr.doc.content.size),
                );
                const spec: PlaceholderSpec = { id: meta.id, side: 1 };
                const widget = Decoration.widget(
                  pos,
                  () => createPlaceholderWidget(meta),
                  spec,
                );
                return mapped.add(tr.doc, [widget]);
              }
              case "remove": {
                const matching = mapped.find(
                  undefined,
                  undefined,
                  (spec: Partial<PlaceholderSpec>) => spec.id === meta.id,
                );
                return matching.length > 0 ? mapped.remove(matching) : mapped;
              }
              default: {
                const _exhaustive: never = meta;
                return _exhaustive;
              }
            }
          },
        },
        props: {
          decorations(state) {
            return (
              uploadPlaceholderPluginKey.getState(state) ?? DecorationSet.empty
            );
          },
        },
      }),
    ];
  },
});

export function addUploadPlaceholder(
  editor: Editor,
  params: {
    id: string;
    pos: number;
    filename: string;
    previewUrl?: string;
  },
) {
  if (editor.isDestroyed) return;
  const meta: UploadPlaceholderMeta = {
    type: "add",
    id: params.id,
    pos: params.pos,
    filename: params.filename,
    previewUrl: params.previewUrl,
  };
  editor.view.dispatch(
    editor.state.tr
      .setMeta("addToHistory", false)
      .setMeta(uploadPlaceholderPluginKey, meta),
  );
}

export function removeUploadPlaceholder(editor: Editor, id: string) {
  if (editor.isDestroyed) return;
  const meta: UploadPlaceholderMeta = {
    type: "remove",
    id,
  };
  editor.view.dispatch(
    editor.state.tr
      .setMeta("addToHistory", false)
      .setMeta(uploadPlaceholderPluginKey, meta),
  );
}

export function findUploadPlaceholderPos(
  state: EditorState,
  id: string,
): number | null {
  const set = uploadPlaceholderPluginKey.getState(state);
  if (!set) return null;
  const matching = set.find(
    undefined,
    undefined,
    (spec: Partial<PlaceholderSpec>) => spec.id === id,
  );
  return matching[0]?.from ?? null;
}

import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { type EditorState, TextSelection } from "@tiptap/pm/state";
import type { uploadTaskImage } from "@/lib/upload-task-image";

export type InsertUploadedAssetOptions = {
  range?: { from: number; to: number };
  pos?: number;
};

type UploadedAsset = Awaited<ReturnType<typeof uploadTaskImage>>;

function createAssetNode(
  state: EditorState,
  asset: UploadedAsset,
): ProseMirrorNode | null {
  if (asset.kind === "image") {
    const imageType = state.schema.nodes.image;
    return imageType
      ? imageType.create({ src: asset.url, alt: asset.alt })
      : null;
  }

  const attachmentType = state.schema.nodes.attachmentCard;
  return attachmentType
    ? attachmentType.create({
        url: asset.url,
        filename: asset.filename,
        mimeType: asset.mimeType,
        size: asset.size,
      })
    : null;
}

function isEmptyParagraph(node: ProseMirrorNode | null | undefined): boolean {
  return Boolean(
    node && node.type.name === "paragraph" && node.content.size === 0,
  );
}

function isSelectionAtTarget(state: EditorState, targetPos: number): boolean {
  const { selection } = state;
  if (selection.from === targetPos || selection.to === targetPos) {
    return true;
  }
  if (
    selection.empty &&
    selection.$from.depth > 0 &&
    isEmptyParagraph(selection.$from.parent)
  ) {
    return (
      selection.$from.before() === targetPos ||
      selection.$from.after() === targetPos
    );
  }
  return false;
}

function findContainerDepth(
  $pos: ReturnType<EditorState["doc"]["resolve"]>,
  nodeType: ProseMirrorNode["type"],
): number {
  for (let depth = $pos.depth - 1; depth >= 0; depth -= 1) {
    const container = $pos.node(depth);
    const index = $pos.index(depth);
    if (
      container.canReplaceWith(index, index, nodeType) ||
      container.canReplaceWith(index + 1, index + 1, nodeType)
    ) {
      return depth;
    }
  }
  return 0;
}

export function insertUploadedAsset(
  editor: Editor,
  asset: UploadedAsset,
  errorMessage: string,
  options?: InsertUploadedAssetOptions,
) {
  const initialState = editor.state;
  const hasExplicitPos = options?.pos !== undefined;
  const clampedExplicitPos = hasExplicitPos
    ? Math.max(0, Math.min(options.pos!, initialState.doc.content.size))
    : null;
  const shouldFollowCursor =
    clampedExplicitPos === null ||
    isSelectionAtTarget(initialState, clampedExplicitPos);

  const chain = editor.chain();
  if (shouldFollowCursor) {
    chain.focus();
  }

  const ran = chain
    .command(({ tr, state, dispatch }) => {
      const assetNode = createAssetNode(state, asset);
      if (!assetNode) return false;

      const originalSelection = state.selection;
      let insertPos: number;

      if (options?.range) {
        const from = Math.max(
          0,
          Math.min(options.range.from, tr.doc.content.size),
        );
        const to = Math.max(
          from,
          Math.min(options.range.to, tr.doc.content.size),
        );
        if (to > from) {
          tr.delete(from, to);
        }
        insertPos = from;
      } else if (clampedExplicitPos !== null) {
        insertPos = Math.max(
          0,
          Math.min(clampedExplicitPos, tr.doc.content.size),
        );
      } else {
        insertPos = originalSelection.to;
      }

      const $pos = tr.doc.resolve(insertPos);

      if (assetNode.isInline) {
        if (
          $pos.parent.isTextblock &&
          $pos.parent.canReplaceWith($pos.index(), $pos.index(), assetNode.type)
        ) {
          tr.insert($pos.pos, assetNode);
          const afterInlinePos = $pos.pos + assetNode.nodeSize;
          if (shouldFollowCursor) {
            tr.setSelection(
              TextSelection.near(tr.doc.resolve(afterInlinePos), 1),
            );
            tr.scrollIntoView();
          } else {
            tr.setSelection(originalSelection.map(tr.doc, tr.mapping));
          }
          if (dispatch) dispatch(tr);
          return true;
        }

        const paragraphType = state.schema.nodes.paragraph;
        if (!paragraphType) return false;
        const wrappedBlock = paragraphType.create(null, assetNode);
        const insertBlockPos =
          $pos.depth === 0 ? $pos.pos : $pos.after($pos.depth);
        tr.insert(insertBlockPos, wrappedBlock);
        if (shouldFollowCursor) {
          const afterInlinePos = insertBlockPos + 1 + assetNode.nodeSize;
          tr.setSelection(
            TextSelection.near(tr.doc.resolve(afterInlinePos), 1),
          );
          tr.scrollIntoView();
        } else {
          tr.setSelection(originalSelection.map(tr.doc, tr.mapping));
        }
        if (dispatch) dispatch(tr);
        return true;
      }

      let afterAssetPos: number;

      if ($pos.depth === 0) {
        if (
          $pos.nodeAfter === null &&
          isEmptyParagraph($pos.nodeBefore) &&
          $pos.index(0) > 0 &&
          tr.doc.canReplaceWith(
            $pos.index(0) - 1,
            $pos.index(0),
            assetNode.type,
          )
        ) {
          const prevStart = $pos.pos - $pos.nodeBefore!.nodeSize;
          tr.replaceWith(prevStart, $pos.pos, assetNode);
          afterAssetPos = prevStart + assetNode.nodeSize;
        } else if (
          isEmptyParagraph($pos.nodeAfter) &&
          tr.doc.canReplaceWith(
            $pos.index(0),
            $pos.index(0) + 1,
            assetNode.type,
          )
        ) {
          tr.replaceWith(
            $pos.pos,
            $pos.pos + $pos.nodeAfter!.nodeSize,
            assetNode,
          );
          afterAssetPos = $pos.pos + assetNode.nodeSize;
        } else {
          tr.insert($pos.pos, assetNode);
          afterAssetPos = $pos.pos + assetNode.nodeSize;
        }
      } else {
        const containerDepth = findContainerDepth($pos, assetNode.type);
        const container = $pos.node(containerDepth);
        const containerIndex = $pos.index(containerDepth);
        const childDepth = containerDepth + 1;

        if (
          containerDepth === $pos.depth - 1 &&
          isEmptyParagraph($pos.parent) &&
          container.canReplaceWith(
            containerIndex,
            containerIndex + 1,
            assetNode.type,
          )
        ) {
          const paraStart = $pos.before($pos.depth);
          const paraEnd = $pos.after($pos.depth);
          tr.replaceWith(paraStart, paraEnd, assetNode);
          afterAssetPos = paraStart + assetNode.nodeSize;
        } else if (
          containerDepth === $pos.depth - 1 &&
          $pos.parent.type.name === "paragraph" &&
          $pos.parentOffset > 0 &&
          $pos.parentOffset < $pos.parent.content.size
        ) {
          tr.split($pos.pos);
          const betweenPos = $pos.pos + 1;
          tr.insert(betweenPos, assetNode);
          afterAssetPos = betweenPos + assetNode.nodeSize;
        } else if (
          containerDepth === $pos.depth - 1 &&
          $pos.parent.isTextblock &&
          $pos.parentOffset === 0 &&
          container.canReplaceWith(
            containerIndex,
            containerIndex,
            assetNode.type,
          )
        ) {
          const blockStart = $pos.before($pos.depth);
          tr.insert(blockStart, assetNode);
          afterAssetPos = blockStart + assetNode.nodeSize;
        } else if (
          containerDepth === $pos.depth - 1 &&
          $pos.parent.type.name === "paragraph" &&
          $pos.parentOffset === $pos.parent.content.size &&
          !$pos.doc.resolve($pos.after($pos.depth)).nodeAfter?.isTextblock
        ) {
          // Splitting at the end of the paragraph keeps sibling upload
          // placeholders (side: 1) mapped into the trailing paragraph so
          // concurrent uploads resolve in insertion order.
          tr.split($pos.pos);
          const betweenPos = $pos.pos + 1;
          tr.insert(betweenPos, assetNode);
          afterAssetPos = betweenPos + assetNode.nodeSize;
        } else {
          const afterBlock = $pos.after(childDepth);
          tr.insert(afterBlock, assetNode);
          afterAssetPos = afterBlock + assetNode.nodeSize;
        }
      }

      const $afterAsset = tr.doc.resolve(afterAssetPos);
      const paragraphType = state.schema.nodes.paragraph;
      if (
        paragraphType &&
        !$afterAsset.nodeAfter?.isTextblock &&
        $afterAsset.parent.canReplaceWith(
          $afterAsset.index(),
          $afterAsset.index(),
          paragraphType,
        )
      ) {
        tr.insert(afterAssetPos, paragraphType.create());
      }

      if (shouldFollowCursor) {
        const nextCursorPos = Math.min(afterAssetPos + 1, tr.doc.content.size);
        tr.setSelection(TextSelection.near(tr.doc.resolve(nextCursorPos), 1));
        tr.scrollIntoView();
      } else {
        tr.setSelection(originalSelection.map(tr.doc, tr.mapping));
      }

      if (dispatch) dispatch(tr);
      return true;
    })
    .run();

  if (!ran) throw new Error(errorMessage);
}

import { AttachmentCard, KaneoImage } from "@kaneo/editor";
import { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { EditorView } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { insertUploadedAsset } from "./insert-uploaded-asset";

let editor: Editor | null = null;

function createEditor(content = "<p></p>") {
  editor = new Editor({
    extensions: [
      StarterKit.configure({ trailingNode: false }),
      KaneoImage,
      AttachmentCard,
    ],
    content,
  });
  return editor;
}

const imageAsset = {
  url: "/api/asset/img-1",
  alt: "Diagram",
  filename: "diagram.png",
  kind: "image" as const,
  mimeType: "image/png",
  size: 120,
};

const fileAsset = {
  url: "/api/asset/file-1",
  alt: "spec",
  filename: "spec.pdf",
  kind: "attachment" as const,
  mimeType: "application/pdf",
  size: 4096,
};

beforeAll(() => {
  vi.spyOn(EditorView.prototype, "coordsAtPos").mockReturnValue({
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  });
});

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("insertUploadedAsset", () => {
  it("appends a trailing paragraph when inserting an image at the end of the document", () => {
    const instance = createEditor("<p></p>");
    instance.commands.setTextSelection(1);

    insertUploadedAsset(instance, imageAsset, "Upload failed", { pos: 1 });

    const types = instance.state.doc.content.content.map(
      (node) => node.type.name,
    );
    expect(types).toEqual(["image", "paragraph"]);
    expect(instance.state.selection.$from.parent.type.name).toBe("paragraph");
    // User can immediately type into the trailing paragraph.
    instance.commands.insertContent("Caption below");
    expect(instance.getText()).toContain("Caption below");
  });

  it("inserts at mapped pos without hijacking the cursor when user moved elsewhere", () => {
    const instance = createEditor("<p></p><p>Typing elsewhere</p>");
    // Move cursor to end of second paragraph ("Typing elsewhere|").
    const endOfDoc = instance.state.doc.content.size - 1;
    instance.commands.setTextSelection(endOfDoc);

    // Insert image at pos 1 (inside first empty paragraph).
    insertUploadedAsset(instance, imageAsset, "Upload failed", { pos: 1 });

    const types = instance.state.doc.content.content.map(
      (node) => node.type.name,
    );
    expect(types).toEqual(["image", "paragraph"]);
    expect(instance.state.selection.$from.parent.textContent).toBe(
      "Typing elsewhere",
    );
    expect(instance.state.selection.from).toBe(
      instance.state.doc.content.size - 1,
    );
  });

  it("inserts cleanly after a NodeSelection on an image without ProseMirror TextSelection warnings", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const instance = createEditor(
        '<img src="/api/asset/first.png" alt="first" />',
      );
      instance.view.dispatch(
        instance.state.tr.setSelection(
          NodeSelection.create(instance.state.doc, 0),
        ),
      );

      insertUploadedAsset(instance, imageAsset, "Upload failed");

      const types = instance.state.doc.content.content.map(
        (node) => node.type.name,
      );
      expect(types).toEqual(["image", "image", "paragraph"]);
      expect(warnSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("TextSelection endpoint"),
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("inserts an inline attachment card and keeps cursor ready for typing", () => {
    const instance = createEditor("<p>Intro</p>");
    instance.commands.setTextSelection(6);

    insertUploadedAsset(instance, fileAsset, "Upload failed", { pos: 6 });

    expect(instance.getHTML()).toContain('data-filename="spec.pdf"');
    expect(instance.state.selection.$from.parent.type.name).toBe("paragraph");
    instance.commands.insertContent(" next");
    expect(instance.getText()).toContain("next");
  });

  it("wraps an inline attachment card in a paragraph when inserted at a block boundary", () => {
    const instance = createEditor(
      '<img src="/api/asset/first.png" alt="first" />',
    );
    instance.view.dispatch(
      instance.state.tr.setSelection(
        NodeSelection.create(instance.state.doc, 0),
      ),
    );

    insertUploadedAsset(instance, fileAsset, "Upload failed");

    const types = instance.state.doc.content.content.map(
      (node) => node.type.name,
    );
    expect(types).toEqual(["image", "paragraph"]);
    expect(instance.getHTML()).toContain('data-filename="spec.pdf"');
  });

  it("throws errorMessage when editor.chain().run() returns false", () => {
    const instance = createEditor("<p></p>");
    const chain = instance.chain();
    vi.spyOn(chain, "run").mockReturnValue(false);
    vi.spyOn(instance, "chain").mockReturnValue(chain);

    expect(() =>
      insertUploadedAsset(instance, imageAsset, "Failed to insert"),
    ).toThrow("Failed to insert");
  });
});

import { Editor } from "@tiptap/core";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  addUploadPlaceholder,
  createUploadPlaceholderId,
  findUploadPlaceholderPos,
  removeUploadPlaceholder,
  UploadPlaceholder,
} from "./upload-placeholder";

let editor: Editor | null = null;

function createEditor(content = "<p>Hello</p>") {
  editor = new Editor({
    extensions: [
      StarterKit,
      Markdown.configure({ markedOptions: { breaks: true, gfm: true } }),
      UploadPlaceholder,
    ],
    content,
  });
  return editor;
}

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("UploadPlaceholder", () => {
  it("renders an image placeholder widget without leaking into markdown or undo history", () => {
    const instance = createEditor("<p>Hello</p>");
    const id = createUploadPlaceholderId();

    addUploadPlaceholder(instance, {
      id,
      pos: 6,
      filename: "shot.png",
      previewUrl: "blob:preview-1",
    });

    expect(findUploadPlaceholderPos(instance.state, id)).toBe(6);

    const widget = instance.view.dom.querySelector<HTMLElement>(
      `[data-upload-placeholder-id="${id}"]`,
    );
    expect(widget).not.toBeNull();
    expect(widget?.classList.contains("is-image")).toBe(true);
    expect(widget?.getAttribute("contenteditable")).toBe("false");
    expect(
      widget
        ?.querySelector<HTMLImageElement>(".kaneo-upload-placeholder-preview")
        ?.getAttribute("src"),
    ).toBe("blob:preview-1");
    expect(
      widget?.querySelector(".kaneo-upload-placeholder-badge")?.textContent,
    ).toContain("shot.png");

    // Never leaks blob URLs or filename into serialized markdown.
    const markdown = instance.getMarkdown();
    expect(markdown).toBe("Hello");
    expect(markdown).not.toContain("blob:");
    expect(markdown).not.toContain("shot.png");

    // Does not create an undo step.
    expect(instance.can().undo()).toBe(false);
  });

  it("renders a file placeholder widget when no previewUrl is provided", () => {
    const instance = createEditor("<p>Notes</p>");
    const id = createUploadPlaceholderId();

    addUploadPlaceholder(instance, {
      id,
      pos: 6,
      filename: "report.pdf",
    });

    const widget = instance.view.dom.querySelector<HTMLElement>(
      `[data-upload-placeholder-id="${id}"]`,
    );
    expect(widget).not.toBeNull();
    expect(widget?.classList.contains("is-file")).toBe(true);
    expect(widget?.querySelector("img")).toBeNull();
    expect(widget?.textContent).toContain("report.pdf");
  });

  it("tracks mapped position across edits and removes cleanly", () => {
    const instance = createEditor("<p>Hello world</p>");
    const id = createUploadPlaceholderId();

    addUploadPlaceholder(instance, {
      id,
      pos: 12,
      filename: "diagram.png",
      previewUrl: "blob:diagram",
    });
    expect(findUploadPlaceholderPos(instance.state, id)).toBe(12);

    // Insert 4 characters before the placeholder.
    instance.commands.insertContentAt(1, "Hey ");
    expect(findUploadPlaceholderPos(instance.state, id)).toBe(16);

    // Insert text after the placeholder without shifting it.
    instance.commands.insertContentAt(16, "!");
    expect(findUploadPlaceholderPos(instance.state, id)).toBe(17);

    removeUploadPlaceholder(instance, id);
    expect(findUploadPlaceholderPos(instance.state, id)).toBeNull();
    expect(
      instance.view.dom.querySelector(`[data-upload-placeholder-id="${id}"]`),
    ).toBeNull();
  });
});

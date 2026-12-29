import type { EditorView } from "@tiptap/pm/view";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  extractClipboardFiles,
  pasteEditorContent,
} from "./paste-editor-content";

function makeClipboardEvent(clipboardData: Partial<DataTransfer> | null) {
  return {
    clipboardData: clipboardData as DataTransfer | null,
    preventDefault: vi.fn(),
  } as unknown as ClipboardEvent;
}

describe("extractClipboardFiles", () => {
  it("returns all files from clipboardData.files in order", () => {
    const first = new File(["a"], "first.png", { type: "image/png" });
    const second = new File(["b"], "second.png", { type: "image/png" });
    const files = extractClipboardFiles({
      files: [first, second] as unknown as FileList,
      items: [] as unknown as DataTransferItemList,
    } as DataTransfer);

    expect(files).toEqual([first, second]);
  });

  it("falls back to clipboardData.items when files is empty", () => {
    const pasted = new File(["img"], "clipboard.png", { type: "image/png" });
    const items = [
      { kind: "string", getAsFile: () => null },
      { kind: "file", getAsFile: () => pasted },
      { kind: "file", getAsFile: () => null },
    ];
    const files = extractClipboardFiles({
      files: [] as unknown as FileList,
      items: items as unknown as DataTransferItemList,
    } as DataTransfer);

    expect(files).toEqual([pasted]);
  });

  it("returns empty array when clipboardData is null", () => {
    expect(extractClipboardFiles(null)).toEqual([]);
  });
});

describe("pasteEditorContent", () => {
  it("uploads every pasted file in order and prevents default", () => {
    const first = new File(["1"], "one.png", { type: "image/png" });
    const second = new File(["2"], "two.png", { type: "image/png" });
    const upload = vi.fn();
    const offerEmbed = vi.fn();
    const event = makeClipboardEvent({
      files: [first, second] as unknown as FileList,
      getData: () => "",
    });

    const handled = pasteEditorContent(
      {} as EditorView,
      event,
      upload,
      offerEmbed,
    );

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload).toHaveBeenNthCalledWith(1, first);
    expect(upload).toHaveBeenNthCalledWith(2, second);
    expect(offerEmbed).not.toHaveBeenCalled();
  });

  it("uploads files extracted from clipboardData.items when files is empty", () => {
    const shot = new File(["bytes"], "screenshot.png", { type: "image/png" });
    const upload = vi.fn();
    const event = makeClipboardEvent({
      files: [] as unknown as FileList,
      items: [
        { kind: "file", getAsFile: () => shot },
      ] as unknown as DataTransferItemList,
      getData: () => "",
    });

    const handled = pasteEditorContent(
      {} as EditorView,
      event,
      upload,
      vi.fn(),
    );

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(upload).toHaveBeenCalledWith(shot);
  });
});

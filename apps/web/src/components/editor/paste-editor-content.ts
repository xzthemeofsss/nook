import type { EditorView } from "@tiptap/pm/view";
import {
  extractIssueKeyFromUrl,
  extractTaskIdFromUrl,
  isYouTubeUrl,
  normalizeUrl,
} from "@/lib/editor-url-utils";
import { pasteMarkdown } from "@/lib/paste-markdown";

export function extractClipboardFiles(
  clipboardData: DataTransfer | null,
): File[] {
  if (!clipboardData) return [];

  const directFiles = Array.from(clipboardData.files ?? []);
  if (directFiles.length > 0) return directFiles;

  const itemFiles: File[] = [];
  for (const item of Array.from(clipboardData.items ?? [])) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (file) itemFiles.push(file);
  }
  return itemFiles;
}

export function pasteEditorContent(
  view: EditorView,
  event: ClipboardEvent,
  upload: (file: File) => void,
  offerEmbed: (url: string, from: number) => void,
): boolean {
  const files = extractClipboardFiles(event.clipboardData);
  if (files.length > 0) {
    event.preventDefault();
    for (const file of files) {
      upload(file);
    }
    return true;
  }

  const plainText = event.clipboardData?.getData("text/plain") || "";
  if (pasteMarkdown(view, event)) return true;

  const pastedText = plainText.trim();
  if (!pastedText || /\s/.test(pastedText)) return false;

  const url = normalizeUrl(pastedText);
  if (!url) return false;

  const issueKey = extractIssueKeyFromUrl(url);
  const taskIdFromUrl = extractTaskIdFromUrl(url);
  if (issueKey || taskIdFromUrl) {
    event.preventDefault();
    view.dispatch(
      view.state.tr.replaceSelectionWith(
        view.state.schema.nodes.kaneoIssueLink.create({
          url,
          issueKey: issueKey || "",
          taskId: taskIdFromUrl || "",
        }),
      ),
    );
    return true;
  }

  if (!isYouTubeUrl(url)) return false;

  event.preventDefault();
  const { from } = view.state.selection;
  const linkMark = view.state.schema.marks.link?.create({ href: url });
  const linkText = view.state.schema.text(url, linkMark ? [linkMark] : []);
  view.dispatch(
    view.state.tr.replaceSelectionWith(linkText, false).scrollIntoView(),
  );
  offerEmbed(url, from);
  return true;
}

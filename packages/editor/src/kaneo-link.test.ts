// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createBaseExtensions } from "./base-extensions";
import type { ResolveExternalLinkPreview } from "./kaneo-link";
import { KaneoMention } from "./kaneo-mention";

let editor: Editor | null = null;

function createEditor(
  editable = true,
  resolveLinkPreview?: ResolveExternalLinkPreview,
) {
  editor = new Editor({
    editable,
    extensions: createBaseExtensions({
      placeholder: "Write something",
      extra: [KaneoMention],
      resolveLinkPreview,
    }),
  });
  return editor;
}

afterEach(() => {
  editor?.destroy();
  editor = null;
  vi.restoreAllMocks();
});

describe("KaneoLink & ExternalAutolink", () => {
  it("parses CJK-adjacent bare URLs and www URLs in markdown while keeping code spans literal", () => {
    const instance = createEditor();
    instance.commands.setContent(
      "参考https://example.com/docs查看，看www.github.com/org/repo。代码 `https://literal.example.com` 和 task-title.tsx。",
      { contentType: "markdown" },
    );

    const html = instance.getHTML();
    expect(html).toContain(
      '<a target="_blank" rel="noopener noreferrer" href="https://example.com/docs">https://example.com/docs</a>',
    );
    expect(html).toContain(
      '<a target="_blank" rel="noopener noreferrer" href="https://www.github.com/org/repo">www.github.com/org/repo</a>',
    );
    expect(html).toContain("<code>https://literal.example.com</code>");
    expect(html).not.toContain('href="https://literal.example.com"');
    expect(html).not.toContain("task-title.tsx</a>");
  });

  it("round-trips autolinked URLs and URL-labelled markdown links without nested anchors", () => {
    const instance = createEditor();
    instance.commands.setContent(
      "正文参考[https://example.com/body-doc](https://example.com/body-doc)查看，以及[see https://a.com](https://b.com)。",
      { contentType: "markdown" },
    );

    const html = instance.getHTML();
    expect(html).toBe(
      '<p>正文参考<a target="_blank" rel="noopener noreferrer" href="https://example.com/body-doc">https://example.com/body-doc</a>查看，以及<a target="_blank" rel="noopener noreferrer" href="https://b.com">see https://a.com</a>。</p>',
    );
    expect(instance.view.dom.querySelectorAll("a a")).toHaveLength(0);
  });

  it("strips unsafe markdown link schemes and credentialed URLs to plain text", () => {
    const instance = createEditor();
    instance.commands.setContent(
      "[evil](javascript:alert(1)) and [cred](http://user:pass@example.com) and http://user:pass@example.com",
      { contentType: "markdown" },
    );

    const html = instance.getHTML();
    expect(html).not.toContain("<a ");
    expect(instance.getText()).toContain("evil");
    expect(instance.getText()).toContain("cred");
  });

  it("renders a span instead of an empty anchor when a link mark has an unsafe href", () => {
    const instance = createEditor();
    instance.commands.setContent({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "blocked",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
      ],
    });

    expect(instance.getHTML()).toBe("<p><span>blocked</span></p>");
  });

  it("autolinks URLs on typing space, CJK boundary, and newline without linking inside code blocks", () => {
    const instance = createEditor();
    instance.commands.insertContent("参考https://example.com/docs");
    expect(instance.getHTML()).not.toContain("<a ");

    instance.commands.insertContent("。");
    expect(instance.getHTML()).toContain(
      'href="https://example.com/docs">https://example.com/docs</a>。',
    );

    instance.commands.insertContent(" www.example.com/path");
    expect(instance.getHTML()).not.toContain("www.example.com/path</a>");
    instance.commands.insertContent(" ");
    expect(instance.getHTML()).toContain(
      'href="https://www.example.com/path">www.example.com/path</a> ',
    );

    // Code block content is never autolinked.
    instance.commands.setContent("");
    instance.commands.setCodeBlock();
    instance.commands.insertContent("https://example.com/code ");
    expect(instance.getHTML()).not.toContain("<a ");
  });

  it("preserves full URLs when typing dots, colons, or question marks character by character", () => {
    const instance = createEditor();
    for (const char of "https://example.com.cn:8080/search?q=1 ") {
      instance.commands.insertContent(char);
    }

    expect(instance.getHTML()).toContain(
      'href="https://example.com.cn:8080/search?q=1">https://example.com.cn:8080/search?q=1</a>',
    );
  });

  it("keeps autolink positions exact when a mention precedes the URL", () => {
    const instance = createEditor();
    instance.commands.insertContent([
      { type: "kaneoMention", attrs: { id: "u1", label: "Ada" } },
      { type: "text", text: " https://example.com/mention " },
    ]);

    expect(instance.getHTML()).toContain(
      'href="https://example.com/mention">https://example.com/mention</a>',
    );
  });

  it("opens safe external links on primary click in both editable and read-only modes", () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);

    for (const editable of [true, false]) {
      openSpy.mockClear();
      const instance = createEditor(editable);
      instance.commands.setContent("Visit https://example.com/docs", {
        contentType: "markdown",
      });

      const anchor = instance.view.dom.querySelector("a");
      expect(anchor).not.toBeNull();

      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        button: 0,
      });
      anchor!.dispatchEvent(event);

      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(openSpy).toHaveBeenCalledWith(
        "https://example.com/docs",
        "_blank",
        "noopener,noreferrer",
      );
      expect(event.defaultPrevented).toBe(true);
      instance.destroy();
      editor = null;
    }
  });

  it("blocks empty or unsafe anchors and ignores clicks when a text selection is active", () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    const instance = createEditor(true);
    instance.commands.setContent("Visit https://example.com/docs", {
      contentType: "markdown",
    });

    // Non-empty ProseMirror selection should not open the link.
    instance.commands.setTextSelection({ from: 7, to: 12 });
    const anchor = instance.view.dom.querySelector("a")!;
    anchor.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
    );
    expect(openSpy).not.toHaveBeenCalled();

    // Empty href attribute must be blocked instead of opening window.location.href.
    instance.commands.setTextSelection(1);
    anchor.setAttribute("href", "");
    const emptyClick = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    anchor.dispatchEvent(emptyClick);
    expect(openSpy).not.toHaveBeenCalled();
    expect(emptyClick.defaultPrevented).toBe(true);

    // Native mailto/relative links pass through without calling window.open.
    anchor.setAttribute("href", "/dashboard");
    const relativeClick = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    anchor.dispatchEvent(relativeClick);
    expect(openSpy).not.toHaveBeenCalled();
    expect(relativeClick.defaultPrevented).toBe(false);
  });

  it("does not intercept single www URLs from pasteMarkdown's sole-inline link check", () => {
    const instance = createEditor();
    const doc = instance.markdown?.parse("www.youtube.com/watch?v=video");
    const soleParagraph = doc?.content?.[0];
    const soleInline = soleParagraph?.content?.[0];

    expect(soleInline?.text).toBe("www.youtube.com/watch?v=video");
    expect(soleInline?.marks?.some((mark) => mark.type === "link")).toBe(true);
  });

  it("linkifies pasted text containing CJK-adjacent URLs while keeping pasted code blocks literal", () => {
    const dispatchPaste = (instance: Editor, text: string) => {
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", {
        value: {
          getData: (type: string) => (type === "text/plain" ? text : ""),
        },
      });
      instance.view.dom.dispatchEvent(event);
    };

    const instance = createEditor();
    dispatchPaste(instance, "参考www.github.com/org/repo查看");
    expect(instance.getHTML()).toContain(
      '<a target="_blank" rel="noopener noreferrer" href="https://www.github.com/org/repo">www.github.com/org/repo</a>',
    );

    instance.commands.setContent("");
    dispatchPaste(instance, "https://example.com/bare-paste");
    expect(instance.getHTML()).toContain(
      '<a target="_blank" rel="noopener noreferrer" href="https://example.com/bare-paste">https://example.com/bare-paste</a>',
    );

    instance.commands.setContent("");
    instance.commands.setCodeBlock();
    dispatchPaste(instance, "https://example.com/in-code");
    expect(instance.getHTML()).not.toContain("<a ");
  });

  it("resolves bare URL links into inline title decorations without mutating markdown", async () => {
    const resolveLinkPreview = vi.fn<ResolveExternalLinkPreview>(async () => ({
      title: "Nook Architecture…",
      fullTitle: "Nook Architecture Guide & Complete Reference",
      siteName: "Nook",
      faviconUrl: "https://example.com/favicon.ico",
    }));

    const instance = createEditor(true, resolveLinkPreview);
    const sourceMarkdown = "See https://example.com/docs for details.";
    instance.commands.setContent(sourceMarkdown, { contentType: "markdown" });
    instance.commands.setTextSelection(1);

    await vi.waitFor(() => {
      const widget = instance.view.dom.querySelector<HTMLAnchorElement>(
        "a.kaneo-resolved-link",
      );
      expect(widget).not.toBeNull();
      expect(widget?.textContent).toBe("Nook Architecture…");
    });

    const widget = instance.view.dom.querySelector<HTMLAnchorElement>(
      "a.kaneo-resolved-link",
    )!;
    expect(widget.getAttribute("href")).toBe("https://example.com/docs");
    expect(widget.getAttribute("target")).toBe("_blank");
    expect(widget.getAttribute("rel")).toBe("noopener noreferrer");
    expect(widget.getAttribute("title")).toBe(
      "Nook Architecture Guide & Complete Reference\nhttps://example.com/docs",
    );
    expect(
      widget.querySelector("span.kaneo-resolved-link-label")?.textContent,
    ).toBe("Nook Architecture…");
    expect(
      widget
        .querySelector("img.kaneo-resolved-link-favicon")
        ?.getAttribute("src"),
    ).toBe("https://example.com/favicon.ico");
    expect(
      instance.view.dom.querySelector(".kaneo-bare-url-replaced"),
    ).not.toBeNull();
    expect(resolveLinkPreview).toHaveBeenCalledTimes(1);
    expect(resolveLinkPreview).toHaveBeenCalledWith("https://example.com/docs");
    expect(instance.getMarkdown()).toBe(
      "See [https://example.com/docs](https://example.com/docs) for details.",
    );

    // Clicking the resolved widget opens the URL safely via KaneoLink.
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    const clickEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    widget.dispatchEvent(clickEvent);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      "https://example.com/docs",
      "_blank",
      "noopener,noreferrer",
    );
    expect(clickEvent.defaultPrevented).toBe(true);
  });

  it("reveals the raw URL when selection enters the link in editable mode, but stays resolved in read-only mode", async () => {
    const resolveLinkPreview = vi.fn<ResolveExternalLinkPreview>(async () => ({
      title: "Resolved Title",
    }));

    const editableEditor = createEditor(true, resolveLinkPreview);
    editableEditor.commands.setContent("See https://example.com/docs here", {
      contentType: "markdown",
    });
    editableEditor.commands.setTextSelection(1);

    await vi.waitFor(() => {
      expect(
        editableEditor.view.dom.querySelector("a.kaneo-resolved-link"),
      ).not.toBeNull();
    });

    // Move selection inside [5, 29] -> raw URL revealed, widget hidden.
    editableEditor.commands.setTextSelection(10);
    expect(
      editableEditor.view.dom.querySelector("a.kaneo-resolved-link"),
    ).toBeNull();
    expect(
      editableEditor.view.dom.querySelector(".kaneo-bare-url-replaced"),
    ).toBeNull();

    // Move selection back outside -> widget reappears without re-fetching.
    editableEditor.commands.setTextSelection(1);
    expect(
      editableEditor.view.dom.querySelector("a.kaneo-resolved-link")
        ?.textContent,
    ).toBe("Resolved Title");
    expect(resolveLinkPreview).toHaveBeenCalledTimes(1);

    editableEditor.destroy();
    editor = null;

    // Read-only mode always renders the resolved title even when selection is inside [from, to].
    const readOnlyEditor = createEditor(false, resolveLinkPreview);
    readOnlyEditor.commands.setContent("https://example.com/docs", {
      contentType: "markdown",
    });
    readOnlyEditor.commands.setTextSelection(5);

    await vi.waitFor(() => {
      expect(
        readOnlyEditor.view.dom.querySelector("a.kaneo-resolved-link")
          ?.textContent,
      ).toBe("Resolved Title");
    });
  });

  it("never resolves or replaces explicit custom-labelled markdown links", async () => {
    const resolveLinkPreview = vi.fn<ResolveExternalLinkPreview>(async () => ({
      title: "Should Not Be Used",
    }));

    const instance = createEditor(true, resolveLinkPreview);
    instance.commands.setContent("Read [Custom label](https://example.com)", {
      contentType: "markdown",
    });
    instance.commands.setTextSelection(1);

    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(resolveLinkPreview).not.toHaveBeenCalled();
    expect(instance.view.dom.querySelector("a.kaneo-resolved-link")).toBeNull();
    expect(instance.view.dom.querySelector("a")?.textContent).toBe(
      "Custom label",
    );
  });
});

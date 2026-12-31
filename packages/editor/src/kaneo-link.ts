import {
  combineTransactionSteps,
  Extension,
  findChildrenInRange,
  getChangedRanges,
  getMarksBetween,
  markPasteRule,
  mergeAttributes,
  PasteRule,
} from "@tiptap/core";
import Link, { type LinkOptions } from "@tiptap/extension-link";
import { isHistoryTransaction } from "@tiptap/pm/history";
import type { MarkType } from "@tiptap/pm/model";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import { ReplaceStep } from "@tiptap/pm/transform";
import {
  createExternalLinkTitlePlugin,
  type ExternalLinkPreviewData,
  type ResolveExternalLinkPreview,
} from "./external-link-title-plugin";
import {
  findExternalLinks,
  isAllowedEditorLinkHref,
  matchExternalLinkAtStart,
  normalizeExternalLinkUrl,
  resolveSafeLinkNavigation,
} from "./external-links";

export type { ExternalLinkPreviewData, ResolveExternalLinkPreview };

export type KaneoLinkOptions = LinkOptions & {
  resolveLinkPreview?: ResolveExternalLinkPreview;
};

const MARKDOWN_LINK_PASTE_REGEX =
  /\[([^[\]]+)\]\(((?:[^\s()]|\([^\s()]*\))+)(?:\s+(?:(["'])(.*?)\3|“(.*?)”|‘(.*?)’))?\)/g;

const UNICODE_WHITESPACE_TRAILING =
  /[\s\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]+$/;

// Terminators that end an autolinked URL while typing without prematurely
// splitting mid-URL punctuation like `.` (domains), `:` (ports), or `?` (query).
const AUTOLINK_TRIGGER_END_REGEX =
  /[\s\uFFFC<>"'`),;!}\]\u2E80-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\u3000-\u303F\uFF00-\uFFEF\u201C\u201D\u2018\u2019\u2026\u2014]$/;

const MULTI_CHAR_TRAILING_PUNCTUATION_REGEX = /[.:?]$/;

function endsWithAutolinkTrigger(text: string): boolean {
  if (!text) return false;
  const lastCode = text.charCodeAt(text.length - 1);
  if (lastCode <= 0x1f || lastCode === 0x7f) return true;
  if (AUTOLINK_TRIGGER_END_REGEX.test(text)) return true;
  return text.length > 1 && MULTI_CHAR_TRAILING_PUNCTUATION_REGEX.test(text);
}

const TOKENIZER_CANDIDATE_START_REGEX = /(?:https?:\/\/|www\.)/gi;
const PRECEDING_WORD_CHAR_REGEX = /[A-Za-z0-9._-]/;

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  for (
    let position = index - 1;
    position >= 0 && text[position] === "\\";
    position -= 1
  ) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function isInsideCodeSpan(text: string, matchIndex: number): boolean {
  let openRunLength = 0;
  let index = 0;

  while (index < matchIndex) {
    if (text[index] !== "`") {
      index += 1;
      continue;
    }
    if (openRunLength === 0 && isEscaped(text, index)) {
      index += 1;
      continue;
    }
    let runLength = 0;
    while (index < matchIndex && text[index] === "`") {
      runLength += 1;
      index += 1;
    }
    if (openRunLength === 0) openRunLength = runLength;
    else if (runLength === openRunLength) openRunLength = 0;
  }

  return openRunLength > 0;
}

function unlinkTrailingWhitespace(
  tr: Transaction,
  range: { from: number; to: number },
  linkType: MarkType,
): void {
  const rangeEnd = tr.doc.resolve(range.to);
  if (!rangeEnd.nodeBefore?.isText) return;

  const trailingWhitespace = tr.doc
    .textBetween(range.from, range.to, "\uFFFC", "\uFFFC")
    .match(UNICODE_WHITESPACE_TRAILING)?.[0];
  if (!trailingWhitespace) return;

  const whitespaceFrom = range.to - trailingWhitespace.length;
  const linkMarks = getMarksBetween(whitespaceFrom, range.to, tr.doc).filter(
    (item) => item.mark.type === linkType,
  );
  if (!linkMarks.length) return;

  const { nodeAfter } = rangeEnd;
  if (
    nodeAfter &&
    linkMarks.some((item) => item.mark.isInSet(nodeAfter.marks))
  ) {
    return;
  }

  const storedMarks = tr.storedMarks;
  tr.removeMark(whitespaceFrom, range.to, linkType);
  tr.setStoredMarks(storedMarks);
  if (tr.selection.empty && tr.selection.from === range.to) {
    tr.removeStoredMark(linkType);
  }
}

function createSafeClickPlugin(): Plugin {
  return new Plugin({
    key: new PluginKey("kaneoSafeLinkClick"),
    props: {
      handleDOMEvents: {
        click(view, event) {
          if (event.button !== 0) return false;
          if (!view.state.selection.empty) return false;

          const domSelection =
            typeof window !== "undefined" ? window.getSelection() : null;
          if (domSelection && !domSelection.isCollapsed) return false;

          const target = event.target;
          const element =
            target instanceof Element
              ? target
              : target instanceof Node
                ? target.parentElement
                : null;
          const anchor = element?.closest("a");
          if (
            !anchor ||
            !view.dom.contains(anchor) ||
            anchor.hasAttribute("download")
          ) {
            return false;
          }

          // Read the raw attribute so `<a href="">` is never resolved against
          // `window.location.href`.
          const rawHref = anchor.getAttribute("href");
          const navigation = resolveSafeLinkNavigation(rawHref);

          switch (navigation.kind) {
            case "external":
              event.preventDefault();
              window.open(navigation.href, "_blank", "noopener,noreferrer");
              return true;
            case "native":
              return false;
            case "blocked":
              event.preventDefault();
              return true;
            default: {
              const _exhaustive: never = navigation;
              return _exhaustive;
            }
          }
        },
      },
    },
  });
}

function createExternalAutolinkPlugin(linkType: MarkType): Plugin {
  return new Plugin({
    key: new PluginKey("kaneoExternalAutolink"),
    appendTransaction(transactions, oldState, newState) {
      const docChanged =
        transactions.some((transaction) => transaction.docChanged) &&
        !oldState.doc.eq(newState.doc);
      if (!docChanged) return;

      if (
        transactions.some(
          (transaction) =>
            isHistoryTransaction(transaction) ||
            Boolean(transaction.getMeta("preventAutolink")),
        )
      ) {
        return;
      }

      const transform = combineTransactionSteps(oldState.doc, [
        ...transactions,
      ]);
      const insertedRanges: Array<{ from: number; to: number }> = [];
      let hasReplaceStep = false;

      transform.steps.forEach((step, index) => {
        if (!(step instanceof ReplaceStep)) return;
        hasReplaceStep = true;
        if (!step.slice.size) return;

        const mapping = transform.mapping.slice(index + 1);
        const from = mapping.map(step.from, 1);
        const to = mapping.map(step.from + step.slice.size, -1);
        if (from < to) {
          insertedRanges.push({ from, to });
        }
      });

      if (!hasReplaceStep) return;

      const { tr } = newState;

      insertedRanges.sort((left, right) => right.to - left.to);
      for (const range of insertedRanges) {
        unlinkTrailingWhitespace(tr, range, linkType);
      }

      const codeMark = newState.schema.marks.code;
      const scannedBlockPositions = new Set<number>();

      getChangedRanges(transform).forEach(({ newRange }) => {
        const textblocks = findChildrenInRange(
          newState.doc,
          newRange,
          (node) => node.isTextblock && !node.type.spec.code,
        );
        if (textblocks.length === 0) return;

        const isMultiBlock = textblocks.length > 1;
        if (!isMultiBlock) {
          const endText = newState.doc.textBetween(
            newRange.from,
            newRange.to,
            "\n",
            "\uFFFC",
          );
          if (!endsWithAutolinkTrigger(endText)) return;
        }

        for (const { node, pos } of textblocks) {
          if (scannedBlockPositions.has(pos)) continue;
          scannedBlockPositions.add(pos);

          const blockText = node.textBetween(
            0,
            node.content.size,
            undefined,
            "\uFFFC",
          );
          for (const match of findExternalLinks(blockText)) {
            const from = pos + 1 + match.start;
            const to = pos + 1 + match.end;

            if (codeMark && newState.doc.rangeHasMark(from, to, codeMark)) {
              continue;
            }
            if (
              getMarksBetween(from, to, newState.doc).some(
                (item) => item.mark.type === linkType,
              )
            ) {
              continue;
            }

            tr.addMark(from, to, linkType.create({ href: match.href }));
          }
        }
      });

      if (!tr.steps.length) return;
      return tr;
    },
  });
}

function stripNestedLinkMarks(
  nodes: Array<{
    type?: string;
    marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
    content?: Array<Record<string, unknown>>;
    [key: string]: unknown;
  }>,
): typeof nodes {
  return nodes.map((node) => {
    const next = { ...node };
    if (Array.isArray(next.marks)) {
      const filtered = next.marks.filter((mark) => mark.type !== "link");
      if (filtered.length > 0) {
        next.marks = filtered;
      } else {
        delete next.marks;
      }
    }
    if (Array.isArray(next.content)) {
      next.content = stripNestedLinkMarks(
        next.content as typeof nodes,
      ) as Array<Record<string, unknown>>;
    }
    return next;
  });
}

export const KaneoLink = Link.extend<KaneoLinkOptions>({
  addOptions() {
    return {
      protocols: [],
      enableClickSelection: false,
      validate: (url: string) => isAllowedEditorLinkHref(url),
      ...this.parent?.(),
      defaultProtocol: "https",
      openOnClick: false,
      autolink: false,
      linkOnPaste: true,
      markdownLinks: true,
      resolveLinkPreview: undefined,
      HTMLAttributes: {
        target: "_blank",
        rel: "noopener noreferrer",
        class: null,
      },
      isAllowedUri: (url: string) => isAllowedEditorLinkHref(url),
      shouldAutoLink: (url: string) => normalizeExternalLinkUrl(url) !== null,
    };
  },

  renderHTML({ HTMLAttributes }) {
    const href =
      typeof HTMLAttributes.href === "string" ? HTMLAttributes.href : "";
    if (!isAllowedEditorLinkHref(href)) {
      return ["span", 0];
    }

    return [
      "a",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes),
      0,
    ];
  },

  parseMarkdown(token, helpers) {
    const href = typeof token.href === "string" ? token.href : "";
    const content = stripNestedLinkMarks(
      helpers.parseInline(token.tokens || []),
    );
    if (!isAllowedEditorLinkHref(href)) {
      return content;
    }

    return helpers.applyMark("link", content, {
      href,
      title: token.title || null,
    });
  },

  addPasteRules() {
    const findPlainUrls = (text: string) =>
      findExternalLinks(text).map((match) => ({
        text: match.text,
        index: match.start,
        data: { href: match.href, title: null, markdown: false },
      }));

    if (!this.options.markdownLinks) {
      return [
        markPasteRule({
          find: findPlainUrls,
          type: this.type,
          getAttributes: (match) => ({
            href: match.data?.href,
          }),
        }),
      ];
    }

    const rule = markPasteRule({
      find: (text: string) => {
        const markdownMatches: Array<{
          index: number;
          text: string;
          replaceWith: string;
          data: { href: string; title: string | null; markdown: boolean };
        }> = [];

        for (const match of text.matchAll(MARKDOWN_LINK_PASTE_REGEX)) {
          const matchIndex = match.index ?? 0;
          const [
            linkSyntax,
            linkText,
            href,
            ,
            straightQuotedTitle,
            curlyDoubleTitle,
            curlySingleTitle,
          ] = match;
          if (
            (matchIndex > 0 && text[matchIndex - 1] === "!") ||
            isEscaped(text, matchIndex) ||
            isInsideCodeSpan(text, matchIndex) ||
            !linkText.trim() ||
            !isAllowedEditorLinkHref(href)
          ) {
            continue;
          }

          const title =
            straightQuotedTitle ?? curlyDoubleTitle ?? curlySingleTitle ?? null;
          markdownMatches.push({
            index: matchIndex,
            text: linkSyntax,
            replaceWith: linkText,
            data: { href, title: title || null, markdown: true },
          });
        }

        const plainUrlMatches = findPlainUrls(text).filter(
          (urlMatch) =>
            !markdownMatches.some(
              (markdownMatch) =>
                markdownMatch.index < urlMatch.index + urlMatch.text.length &&
                urlMatch.index <
                  markdownMatch.index + markdownMatch.text.length,
            ),
        );

        return [...markdownMatches, ...plainUrlMatches];
      },
      type: this.type,
      getAttributes: (match) => ({
        href: match.data?.href,
        title: match.data?.title ?? null,
      }),
    });

    return [
      new PasteRule({
        find: rule.find,
        handler: (props) => {
          const result = rule.handler(props);
          if (
            result !== null &&
            props.state.tr.steps.length > 0 &&
            props.match.data?.markdown
          ) {
            props.state.tr.setMeta("preventAutolink", true);
          }
          return result;
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    const parentPlugins = this.parent?.() ?? [];
    const plugins: Plugin[] = [
      createSafeClickPlugin(),
      createExternalAutolinkPlugin(this.type),
    ];
    if (this.options.resolveLinkPreview) {
      plugins.push(
        createExternalLinkTitlePlugin(
          this.type,
          this.options.resolveLinkPreview,
        ),
      );
    }
    return [...plugins, ...parentPlugins];
  },
});

export const ExternalAutolink = Extension.create({
  name: "externalAutolink",

  markdownTokenName: "kaneoAutoLink",

  markdownTokenizer: {
    name: "kaneoAutoLink",
    level: "inline",
    start(src: string) {
      TOKENIZER_CANDIDATE_START_REGEX.lastIndex = 0;
      let match = TOKENIZER_CANDIDATE_START_REGEX.exec(src);
      while (match !== null) {
        const index = match.index;
        if (index === 0 || !PRECEDING_WORD_CHAR_REGEX.test(src[index - 1])) {
          return index;
        }
        match = TOKENIZER_CANDIDATE_START_REGEX.exec(src);
      }
      return -1;
    },
    tokenize(src, tokens) {
      const previous = tokens[tokens.length - 1];
      if (
        previous?.type === "text" &&
        typeof previous.raw === "string" &&
        PRECEDING_WORD_CHAR_REGEX.test(previous.raw[previous.raw.length - 1])
      ) {
        return undefined;
      }

      const matched = matchExternalLinkAtStart(src);
      if (!matched) return undefined;

      return {
        type: "kaneoAutoLink",
        raw: matched.text,
        text: matched.text,
        href: matched.href,
      };
    },
  },

  parseMarkdown(token, helpers) {
    const text = typeof token.text === "string" ? token.text : token.raw;
    const href = typeof token.href === "string" ? token.href : "";
    if (!text || !isAllowedEditorLinkHref(href)) {
      return helpers.createTextNode(text || "");
    }

    return helpers.applyMark("link", [helpers.createTextNode(text)], {
      href,
      title: null,
    });
  },
});

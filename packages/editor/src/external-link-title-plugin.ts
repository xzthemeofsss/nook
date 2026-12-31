import type { MarkType, Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { normalizeExternalLinkUrl } from "./external-links";

export type ExternalLinkPreviewData = {
  readonly title: string | null;
  readonly fullTitle?: string | null;
  readonly siteName?: string | null;
  readonly faviconUrl?: string | null;
};

export type ResolveExternalLinkPreview = (
  href: string,
) => Promise<ExternalLinkPreviewData | null>;

type BareUrlLinkRange = {
  readonly from: number;
  readonly to: number;
  readonly href: string;
};

type PluginMeta =
  | {
      readonly kind: "resolved";
      readonly href: string;
      readonly preview: ExternalLinkPreviewData | null;
    }
  | { readonly kind: "focus" };

type ExternalLinkTitlePluginState = {
  readonly previews: ReadonlyMap<string, ExternalLinkPreviewData | null>;
  readonly revision: number;
};

const EXTERNAL_LINK_TITLE_PLUGIN_KEY =
  new PluginKey<ExternalLinkTitlePluginState>("kaneoExternalLinkTitle");

function findBareUrlLinkRanges(
  doc: ProseMirrorNode,
  linkType: MarkType,
): BareUrlLinkRange[] {
  const codeMark = doc.type.schema.marks.code;
  const ranges: BareUrlLinkRange[] = [];

  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    if (node.type.spec.code) return false;

    let offset = 0;
    let runHref: string | null = null;
    let runFrom = 0;
    let runTo = 0;
    let runText = "";

    const flushRun = () => {
      if (runHref !== null && runFrom < runTo) {
        const normalizedHref = normalizeExternalLinkUrl(runHref);
        if (
          normalizedHref &&
          normalizeExternalLinkUrl(runText) === normalizedHref
        ) {
          ranges.push({ from: runFrom, to: runTo, href: normalizedHref });
        }
      }
      runHref = null;
      runFrom = 0;
      runTo = 0;
      runText = "";
    };

    node.forEach((child) => {
      const childFrom = pos + 1 + offset;
      const childTo = childFrom + child.nodeSize;
      offset += child.nodeSize;

      if (!child.isText || !child.text) {
        flushRun();
        return;
      }

      if (codeMark && codeMark.isInSet(child.marks)) {
        flushRun();
        return;
      }

      const linkMark = linkType.isInSet(child.marks);
      const href =
        linkMark && typeof linkMark.attrs.href === "string"
          ? linkMark.attrs.href
          : null;

      if (!href) {
        flushRun();
        return;
      }

      if (runHref === href && runTo === childFrom) {
        runTo = childTo;
        runText += child.text;
      } else {
        flushRun();
        runHref = href;
        runFrom = childFrom;
        runTo = childTo;
        runText = child.text;
      }
    });

    flushRun();
    return false;
  });

  return ranges;
}

function createResolvedLinkWidget(
  href: string,
  title: string,
  fullTitle?: string | null,
  faviconUrl?: string | null,
): HTMLAnchorElement {
  const tooltipTitle = fullTitle?.trim() || title;
  const anchor = document.createElement("a");
  anchor.className = "kaneo-resolved-link";
  anchor.href = href;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.title = `${tooltipTitle}\n${href}`;
  anchor.contentEditable = "false";

  // Keep the widget mounted across mousedown -> click so clicking a resolved
  // link reliably reaches KaneoLink's safe click handler instead of being torn
  // down when the click moves selection into the underlying bare URL range.
  anchor.addEventListener("mousedown", (event) => {
    if (event.button === 0) {
      event.preventDefault();
    }
  });

  const safeFaviconUrl = faviconUrl
    ? normalizeExternalLinkUrl(faviconUrl)
    : null;
  if (safeFaviconUrl) {
    const img = document.createElement("img");
    img.className = "kaneo-resolved-link-favicon";
    img.src = safeFaviconUrl;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      img.style.display = "none";
    });
    anchor.appendChild(img);
  }

  const label = document.createElement("span");
  label.className = "kaneo-resolved-link-label";
  label.textContent = title;
  anchor.appendChild(label);

  return anchor;
}

export function createExternalLinkTitlePlugin(
  linkType: MarkType,
  resolveLinkPreview: ResolveExternalLinkPreview,
): Plugin<ExternalLinkTitlePluginState> {
  const requestedHrefs = new Set<string>();
  let currentView: EditorView | null = null;
  let destroyed = false;

  const scheduleResolutions = (view: EditorView) => {
    if (destroyed || view.isDestroyed) return;

    const ranges = findBareUrlLinkRanges(view.state.doc, linkType);
    for (const { href } of ranges) {
      if (requestedHrefs.has(href)) continue;
      requestedHrefs.add(href);

      Promise.resolve()
        .then(() => resolveLinkPreview(href))
        .then(
          (preview) => preview ?? null,
          () => null,
        )
        .then((preview) => {
          if (destroyed || !currentView || currentView.isDestroyed) return;
          const meta: PluginMeta = { kind: "resolved", href, preview };
          currentView.dispatch(
            currentView.state.tr
              .setMeta(EXTERNAL_LINK_TITLE_PLUGIN_KEY, meta)
              .setMeta("addToHistory", false),
          );
        });
    }
  };

  return new Plugin<ExternalLinkTitlePluginState>({
    key: EXTERNAL_LINK_TITLE_PLUGIN_KEY,
    state: {
      init() {
        return { previews: new Map(), revision: 0 };
      },
      apply(tr, value) {
        const meta = tr.getMeta(EXTERNAL_LINK_TITLE_PLUGIN_KEY) as
          | PluginMeta
          | undefined;
        if (!meta) return value;

        if (meta.kind === "focus") {
          return { previews: value.previews, revision: value.revision + 1 };
        }

        const nextPreviews = new Map(value.previews);
        nextPreviews.set(meta.href, meta.preview);
        return { previews: nextPreviews, revision: value.revision + 1 };
      },
    },
    view(editorView) {
      currentView = editorView;
      destroyed = false;
      scheduleResolutions(editorView);

      return {
        update(view, prevState) {
          currentView = view;
          if (!prevState.doc.eq(view.state.doc)) {
            scheduleResolutions(view);
          }
        },
        destroy() {
          destroyed = true;
          currentView = null;
        },
      };
    },
    props: {
      handleDOMEvents: {
        focus(view) {
          if (destroyed || view.isDestroyed) return false;
          const meta: PluginMeta = { kind: "focus" };
          view.dispatch(
            view.state.tr
              .setMeta(EXTERNAL_LINK_TITLE_PLUGIN_KEY, meta)
              .setMeta("addToHistory", false),
          );
          return false;
        },
        blur(view) {
          if (destroyed || view.isDestroyed) return false;
          const meta: PluginMeta = { kind: "focus" };
          view.dispatch(
            view.state.tr
              .setMeta(EXTERNAL_LINK_TITLE_PLUGIN_KEY, meta)
              .setMeta("addToHistory", false),
          );
          return false;
        },
      },
      decorations(state) {
        const pluginState = EXTERNAL_LINK_TITLE_PLUGIN_KEY.getState(state);
        if (!pluginState || pluginState.previews.size === 0) {
          return DecorationSet.empty;
        }

        const editable = currentView ? currentView.editable : true;
        const selectionActive =
          !currentView ||
          !currentView.dom.isConnected ||
          currentView.hasFocus();
        const { selection } = state;

        const decorations: Decoration[] = [];
        for (const { from, to, href } of findBareUrlLinkRanges(
          state.doc,
          linkType,
        )) {
          const preview = pluginState.previews.get(href);
          const title = preview?.title?.trim();
          if (!title) continue;

          const overlapsSelection =
            editable &&
            selectionActive &&
            !(selection.to < from || selection.from > to);
          if (overlapsSelection) continue;

          const tooltipTitle = preview?.fullTitle?.trim() || title;
          decorations.push(
            Decoration.inline(from, to, { class: "kaneo-bare-url-replaced" }),
          );
          decorations.push(
            Decoration.widget(
              from,
              () =>
                createResolvedLinkWidget(
                  href,
                  title,
                  preview?.fullTitle,
                  preview?.faviconUrl,
                ),
              {
                side: -1,
                key: `kaneo-resolved-link:${href}:${title}:${tooltipTitle}:${preview?.faviconUrl ?? ""}`,
              },
            ),
          );
        }

        return decorations.length > 0
          ? DecorationSet.create(state.doc, decorations)
          : DecorationSet.empty;
      },
    },
  });
}

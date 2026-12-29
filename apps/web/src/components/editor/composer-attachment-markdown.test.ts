import { describe, expect, it } from "vite-plus/test";
import {
  type ComposerAttachmentItem,
  combineComposerMarkdown,
  formatAttachmentMarkdown,
} from "./composer-attachment-markdown";

function makeItem(
  overrides: Partial<ComposerAttachmentItem> = {},
): ComposerAttachmentItem {
  return {
    id: "att-1",
    filename: "screenshot.png",
    alt: "screenshot",
    mimeType: "image/png",
    size: 1024,
    mediaKind: "image",
    status: { kind: "ready", url: "/api/asset/asset-1", assetId: "asset-1" },
    ...overrides,
  };
}

describe("formatAttachmentMarkdown", () => {
  it("formats ready image and file attachments and escapes brackets", () => {
    expect(
      formatAttachmentMarkdown(
        makeItem({
          alt: "Error [v2] \\ stack",
          status: { kind: "ready", url: "/api/asset/img (1).png" },
        }),
      ),
    ).toBe("![Error \\[v2\\] \\\\ stack](/api/asset/img%20%281%29.png)");

    expect(
      formatAttachmentMarkdown(
        makeItem({
          mediaKind: "attachment",
          filename: "report [final].pdf",
          mimeType: "application/pdf",
          status: { kind: "ready", url: "/api/asset/doc-1" },
        }),
      ),
    ).toBe("[report \\[final\\].pdf](/api/asset/doc-1)");
  });

  it("falls back to filename when image alt is empty and returns null for non-ready items", () => {
    expect(formatAttachmentMarkdown(makeItem({ alt: "" }))).toBe(
      "![screenshot.png](/api/asset/asset-1)",
    );
    expect(
      formatAttachmentMarkdown(makeItem({ status: { kind: "uploading" } })),
    ).toBeNull();
    expect(
      formatAttachmentMarkdown(
        makeItem({ status: { kind: "failed", message: "Network error" } }),
      ),
    ).toBeNull();
  });
});

describe("combineComposerMarkdown", () => {
  it("returns only joined attachment markdown when body is empty", () => {
    const items = [
      makeItem({
        id: "1",
        alt: "first",
        status: { kind: "ready", url: "/api/asset/1" },
      }),
      makeItem({
        id: "2",
        mediaKind: "attachment",
        filename: "spec.pdf",
        status: { kind: "ready", url: "/api/asset/2" },
      }),
    ];

    expect(combineComposerMarkdown("", items)).toBe(
      "![first](/api/asset/1)\n\n[spec.pdf](/api/asset/2)",
    );
    expect(combineComposerMarkdown("   \n ", items)).toBe(
      "![first](/api/asset/1)\n\n[spec.pdf](/api/asset/2)",
    );
  });

  it("appends only ready attachments separated by blank lines after body markdown", () => {
    const items = [
      makeItem({
        id: "1",
        alt: "first",
        status: { kind: "uploading" },
      }),
      makeItem({
        id: "2",
        alt: "second",
        status: { kind: "ready", url: "/api/asset/2" },
      }),
      makeItem({
        id: "3",
        alt: "third",
        status: { kind: "failed", message: "timeout" },
      }),
      makeItem({
        id: "4",
        mediaKind: "attachment",
        filename: "notes.txt",
        status: { kind: "ready", url: "/api/asset/4" },
      }),
    ];

    expect(combineComposerMarkdown("Check this out:\n", items)).toBe(
      "Check this out:\n\n![second](/api/asset/2)\n\n[notes.txt](/api/asset/4)",
    );
  });

  it("preserves body markdown unchanged when no attachments are ready", () => {
    expect(
      combineComposerMarkdown("Draft text", [
        makeItem({ status: { kind: "uploading" } }),
      ]),
    ).toBe("Draft text");
  });
});

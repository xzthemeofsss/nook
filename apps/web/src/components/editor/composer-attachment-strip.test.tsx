import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  type ComposerAttachmentItem,
  ComposerAttachmentStrip,
} from "./composer-attachment-strip";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) =>
      options?.defaultValue ?? _key,
  }),
}));

afterEach(cleanup);

function makeItem(
  overrides: Partial<ComposerAttachmentItem> = {},
): ComposerAttachmentItem {
  return {
    id: "item-1",
    filename: "shot.png",
    alt: "shot",
    mimeType: "image/png",
    size: 512,
    mediaKind: "image",
    previewUrl: "blob:shot",
    status: { kind: "ready", url: "/api/asset/1", assetId: "1" },
    ...overrides,
  };
}

describe("ComposerAttachmentStrip", () => {
  it("renders nothing when there are no items", () => {
    const { container } = render(
      <ComposerAttachmentStrip items={[]} onRemove={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders uploading, ready, and failed image tiles with preview, retry, and remove actions", () => {
    const onRemove = vi.fn();
    const onRetry = vi.fn();
    const onPreview = vi.fn();

    render(
      <ComposerAttachmentStrip
        items={[
          makeItem({
            id: "uploading-img",
            alt: "uploading shot",
            previewUrl: "blob:uploading",
            status: { kind: "uploading" },
          }),
          makeItem({
            id: "ready-img",
            alt: "ready shot",
            previewUrl: "blob:ready",
            status: { kind: "ready", url: "/api/asset/ready" },
          }),
          makeItem({
            id: "failed-img",
            alt: "failed shot",
            previewUrl: "blob:failed",
            status: { kind: "failed", message: "Upload timed out" },
          }),
        ]}
        onRemove={onRemove}
        onRetry={onRetry}
        onPreview={onPreview}
      />,
    );

    expect(screen.getByText("Uploading...")).toBeInTheDocument();

    // Ready tile preserves local blob preview to avoid post-upload flicker.
    const readyImg = screen.getByRole("img", { name: "ready shot" });
    expect(readyImg).toHaveAttribute("src", "blob:ready");

    fireEvent.click(readyImg.closest("button")!);
    expect(onPreview).toHaveBeenCalledWith("blob:ready", "ready shot");

    const retryButton = screen.getByRole("button", { name: "Retry upload" });
    expect(retryButton).toHaveAttribute("title", "Upload timed out");
    fireEvent.click(retryButton);
    expect(onRetry).toHaveBeenCalledWith("failed-img");

    const removeButtons = screen.getAllByRole("button", {
      name: "Remove attachment",
    });
    expect(removeButtons).toHaveLength(3);
    fireEvent.click(removeButtons[1]!);
    expect(onRemove).toHaveBeenCalledWith("ready-img");
  });

  it("renders compact file chips for non-image attachments with retry and remove", () => {
    const onRemove = vi.fn();
    const onRetry = vi.fn();

    render(
      <ComposerAttachmentStrip
        items={[
          makeItem({
            id: "file-ready",
            mediaKind: "attachment",
            filename: "proposal.pdf",
            mimeType: "application/pdf",
            previewUrl: undefined,
            status: { kind: "ready", url: "/api/asset/doc-1" },
          }),
          makeItem({
            id: "file-failed",
            mediaKind: "attachment",
            filename: "broken.zip",
            mimeType: "application/zip",
            previewUrl: undefined,
            status: { kind: "failed", message: "Too large" },
          }),
        ]}
        onRemove={onRemove}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText("proposal.pdf")).toBeInTheDocument();
    expect(screen.getByText("broken.zip")).toBeInTheDocument();

    const retryButton = screen.getByRole("button", { name: "Retry upload" });
    expect(retryButton).toHaveAttribute("title", "Too large");
    fireEvent.click(retryButton);
    expect(onRetry).toHaveBeenCalledWith("file-failed");

    const removeButtons = screen.getAllByRole("button", {
      name: "Remove attachment",
    });
    fireEvent.click(removeButtons[0]!);
    expect(onRemove).toHaveBeenCalledWith("file-ready");
  });
});

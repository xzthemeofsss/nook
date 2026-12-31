import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import getExternalLinkPreview from "@/fetchers/external-link/get-external-link-preview";
import { LinkifiedText } from "./linkified-text";

vi.mock("@/fetchers/external-link/get-external-link-preview", () => ({
  default: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("LinkifiedText", () => {
  it("renders plain text without extra wrappers when no external links exist", () => {
    const { container } = render(
      <div data-testid="wrapper">
        <LinkifiedText text="Fix task-title.tsx for v1.2.3" />
      </div>,
    );

    const wrapper = container.querySelector('[data-testid="wrapper"]')!;
    expect(wrapper.childNodes).toHaveLength(1);
    expect(wrapper.textContent).toBe("Fix task-title.tsx for v1.2.3");
    expect(wrapper.querySelector("a")).toBeNull();
  });

  it("renders clickable external links with target, rel, title, and CJK boundaries", () => {
    render(
      <LinkifiedText text="参考https://example.com/docs查看，以及看www.github.com/org/repo。" />,
    );

    const docsLink = screen.getByRole("link", {
      name: "https://example.com/docs",
    });
    expect(docsLink).toHaveAttribute("href", "https://example.com/docs");
    expect(docsLink).toHaveAttribute("target", "_blank");
    expect(docsLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(docsLink).toHaveAttribute("title", "https://example.com/docs");

    const wwwLink = screen.getByRole("link", {
      name: "www.github.com/org/repo",
    });
    expect(wwwLink).toHaveAttribute("href", "https://www.github.com/org/repo");
    expect(wwwLink).toHaveAttribute("target", "_blank");
    expect(wwwLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(wwwLink).toHaveAttribute("title", "https://www.github.com/org/repo");
  });

  it("stops pointer, touch, click, and keydown propagation when stopPropagation is enabled", () => {
    const onClick = vi.fn();
    const onPointerDown = vi.fn();
    const onTouchStart = vi.fn();
    const onKeyDown = vi.fn();

    render(
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onTouchStart={onTouchStart}
        onKeyDown={onKeyDown}
      >
        <LinkifiedText
          text="See https://example.com/docs"
          stopPropagation
          linkClassName="custom-link"
        />
      </div>,
    );

    const link = screen.getByRole("link", { name: "https://example.com/docs" });
    expect(link).toHaveClass("custom-link");

    fireEvent.pointerDown(link);
    fireEvent.touchStart(link);
    fireEvent.click(link);
    fireEvent.keyDown(link, { key: "Enter" });

    expect(onPointerDown).not.toHaveBeenCalled();
    expect(onTouchStart).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    expect(onKeyDown).not.toHaveBeenCalled();
  });

  it("renders resolved title chip with fullTitle tooltip and favicon when QueryClientProvider is present and hides broken favicons", async () => {
    vi.mocked(getExternalLinkPreview).mockResolvedValueOnce({
      url: "https://example.com/docs",
      title: "Nook Docs…",
      fullTitle: "Nook Documentation — Complete Guide",
      siteName: "Nook",
      host: "example.com",
      faviconUrl: "https://example.com/favicon.ico",
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <LinkifiedText text="Read https://example.com/docs today" />
      </QueryClientProvider>,
    );

    const link = await waitFor(() =>
      screen.getByRole("link", { name: "Nook Docs…" }),
    );
    expect(link).toHaveAttribute("href", "https://example.com/docs");
    expect(link).toHaveAttribute(
      "title",
      "Nook Documentation — Complete Guide\nhttps://example.com/docs",
    );
    expect(link).toHaveClass("inline-flex", "no-underline");

    const favicon = container.querySelector("img");
    expect(favicon).not.toBeNull();
    expect(favicon).toHaveAttribute("src", "https://example.com/favicon.ico");
    fireEvent.error(favicon!);
    expect(container.querySelector("img")).toBeNull();
  });

  it("falls back to raw URL on null title or fetcher error and skips fetching when resolveTitles is false", async () => {
    vi.mocked(getExternalLinkPreview).mockRejectedValueOnce(
      new Error("network error"),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <LinkifiedText text="Broken https://example.com/fail" />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(getExternalLinkPreview).toHaveBeenCalledWith(
        "https://example.com/fail",
      ),
    );
    expect(
      screen.getByRole("link", { name: "https://example.com/fail" }),
    ).toHaveAttribute("title", "https://example.com/fail");

    vi.mocked(getExternalLinkPreview).mockClear();
    cleanup();

    render(
      <QueryClientProvider client={queryClient}>
        <LinkifiedText
          text="Public https://example.com/public"
          resolveTitles={false}
        />
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole("link", { name: "https://example.com/public" }),
    ).toBeInTheDocument();
    expect(getExternalLinkPreview).not.toHaveBeenCalled();
  });
});

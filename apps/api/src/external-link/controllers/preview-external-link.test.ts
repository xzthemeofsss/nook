import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import previewExternalLink, {
  clearExternalLinkPreviewCache,
} from "./preview-external-link";

const allowAllDestinations = async () => {};

beforeEach(() => {
  clearExternalLinkPreviewCache();
});

describe("previewExternalLink", () => {
  it("rejects malformed, non-http(s), or credentialed URLs with 400", async () => {
    for (const badUrl of [
      "not-a-url",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "https://user:pass@example.com/secret",
    ]) {
      await expect(
        previewExternalLink(badUrl, {
          assertDestination: allowAllDestinations,
          fetcher: vi.fn(),
        }),
      ).rejects.toBeInstanceOf(HTTPException);
    }
  });

  it("resolves webpage metadata from HTML and caches results ignoring #hash", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          `<html><head><meta property="og:title" content="Nook Docs" /><meta property="og:site_name" content="Nook" /><link rel="icon" href="/favicon.svg" /></head><body>Body</body></html>`,
          {
            status: 200,
            headers: { "content-type": "text/html; charset=utf-8" },
          },
        ),
    );

    const first = await previewExternalLink(
      "https://example.com/docs#section-1",
      {
        assertDestination: allowAllDestinations,
        fetcher,
      },
    );
    const second = await previewExternalLink(
      "https://example.com/docs#section-2",
      {
        assertDestination: allowAllDestinations,
        fetcher,
      },
    );

    expect(first).toEqual({
      url: "https://example.com/docs",
      title: "Nook Docs",
      fullTitle: "Nook Docs",
      siteName: "Nook",
      host: "example.com",
      faviconUrl: "https://example.com/favicon.svg",
    });
    expect(second).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent in-flight requests for the same URL", async () => {
    let resolveFetch!: (value: Response) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const firstPromise = previewExternalLink("https://example.com/concurrent", {
      assertDestination: allowAllDestinations,
      fetcher,
    });
    const secondPromise = previewExternalLink(
      "https://example.com/concurrent#top",
      {
        assertDestination: allowAllDestinations,
        fetcher,
      },
    );

    await vi.waitFor(() => {
      expect(fetcher).toHaveBeenCalledTimes(1);
    });

    resolveFetch(
      new Response("<head><title>Concurrent Page</title></head>", {
        status: 200,
        headers: { "content-type": "text/html" },
      }),
    );

    const [first, second] = await Promise.all([firstPromise, secondPromise]);
    expect(first.title).toBe("Concurrent Page");
    expect(second).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("validates every redirect hop with SSRF checks and blocks redirects to private hosts", async () => {
    const assertDestination = vi.fn(async (url: string) => {
      if (url.includes("127.0.0.1")) {
        throw new Error("Blocked private destination");
      }
    });

    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (target === "https://example.com/redirect-private") {
        return new Response(null, {
          status: 302,
          headers: { location: "http://127.0.0.1/admin" },
        });
      }
      return new Response("<head><title>Secret</title></head>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    });

    const result = await previewExternalLink(
      "https://example.com/redirect-private",
      {
        assertDestination,
        fetcher,
      },
    );

    expect(result).toEqual({
      url: "https://example.com/redirect-private",
      title: null,
      fullTitle: null,
      siteName: null,
      host: "example.com",
      faviconUrl: null,
    });
    expect(assertDestination).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("follows safe redirects up to 3 hops and resolves relative favicons against the final URL", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (target === "https://short.example.com/go") {
        return new Response(null, {
          status: 301,
          headers: { location: "https://docs.example.com/guide" },
        });
      }
      return new Response(
        '<head><title>Final Guide</title><link rel="icon" href="/icon.png" /></head>',
        { status: 200, headers: { "content-type": "text/html" } },
      );
    });

    const result = await previewExternalLink("https://short.example.com/go", {
      assertDestination: allowAllDestinations,
      fetcher,
    });

    expect(result).toEqual({
      url: "https://short.example.com/go",
      title: "Final Guide",
      fullTitle: "Final Guide",
      siteName: null,
      host: "short.example.com",
      faviconUrl: "https://docs.example.com/icon.png",
    });
  });

  it("resolves X status URLs via FxTwitter and falls back to Twitter oEmbed", async () => {
    const fxFetcher = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (target === "https://api.fxtwitter.com/yetone/status/12345") {
        return new Response(
          JSON.stringify({
            tweet: {
              author: { screen_name: "yetone", name: "Yetone" },
              text: "Launching smart link previews",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const fxResult = await previewExternalLink(
      "https://x.com/yetone/status/12345?s=20",
      {
        assertDestination: allowAllDestinations,
        fetcher: fxFetcher,
      },
    );
    expect(fxResult).toEqual({
      url: "https://x.com/yetone/status/12345?s=20",
      title: "@yetone: Launching smart link previews",
      fullTitle: "@yetone: Launching smart link previews",
      siteName: "X",
      host: "x.com",
      faviconUrl: "https://abs.twimg.com/favicons/twitter.3.ico",
    });
    expect(fxFetcher).toHaveBeenCalledTimes(1);

    clearExternalLinkPreviewCache();

    const oembedFetcher = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (target.startsWith("https://api.fxtwitter.com/")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      if (target.startsWith("https://publish.twitter.com/oembed")) {
        return new Response(
          JSON.stringify({
            author_name: "Yetone",
            html: "<blockquote><p>Fallback tweet body</p></blockquote>",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const oembedResult = await previewExternalLink(
      "https://x.com/yetone/status/12345",
      {
        assertDestination: allowAllDestinations,
        fetcher: oembedFetcher,
      },
    );
    expect(oembedResult.title).toBe("Yetone: Fallback tweet body");
    expect(oembedResult.siteName).toBe("X");
  });

  it("resolves YouTube URLs via oEmbed", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (target.startsWith("https://www.youtube.com/oembed")) {
        return new Response(
          JSON.stringify({
            title: "Nook Demo Video",
            provider_name: "YouTube",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const result = await previewExternalLink(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      {
        assertDestination: allowAllDestinations,
        fetcher,
      },
    );

    expect(result).toEqual({
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      title: "Nook Demo Video",
      fullTitle: "Nook Demo Video",
      siteName: "YouTube",
      host: "www.youtube.com",
      faviconUrl: "https://www.youtube.com/favicon.ico",
    });
  });

  it("returns null metadata without throwing on non-HTML responses or upstream failures", async () => {
    const binaryFetcher = vi.fn(
      async () =>
        new Response("PNGDATA", {
          status: 200,
          headers: { "content-type": "image/png" },
        }),
    );

    const binaryResult = await previewExternalLink(
      "https://example.com/image.png",
      {
        assertDestination: allowAllDestinations,
        fetcher: binaryFetcher,
      },
    );
    expect(binaryResult.title).toBeNull();

    const failingFetcher = vi.fn(async () => {
      throw new Error("ECONNRESET");
    });

    const failedResult = await previewExternalLink(
      "https://example.com/broken",
      {
        assertDestination: allowAllDestinations,
        fetcher: failingFetcher,
      },
    );
    expect(failedResult).toEqual({
      url: "https://example.com/broken",
      title: null,
      fullTitle: null,
      siteName: null,
      host: "example.com",
      faviconUrl: null,
    });
  });

  it("applies site templates to produce concise title and preserved fullTitle", async () => {
    const githubFetcher = vi.fn(
      async () =>
        new Response(
          `<html><head><title>Fix memory leak in background worker · Issue #42 · usekaneo/kaneo · GitHub</title><meta property="og:site_name" content="GitHub" /><link rel="icon" href="https://github.githubassets.com/favicons/favicon.svg" /></head></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        ),
    );

    const ghResult = await previewExternalLink(
      "https://github.com/usekaneo/kaneo/issues/42",
      {
        assertDestination: allowAllDestinations,
        fetcher: githubFetcher,
      },
    );
    expect(ghResult).toEqual({
      url: "https://github.com/usekaneo/kaneo/issues/42",
      title: "usekaneo/kaneo#42 Fix memory leak in background…",
      fullTitle: "usekaneo/kaneo#42 Fix memory leak in background worker",
      siteName: "GitHub",
      host: "github.com",
      faviconUrl: "https://github.githubassets.com/favicons/favicon.svg",
    });

    const xFetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            tweet: {
              author: { screen_name: "yetone" },
              text: "刚刚试了一下 (autoresearch / https://github.com/karpathy/autoresearch) 效果惊人，完整评测和对比数据都在这篇帖子里整理好了（https://t.co/abc123）",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );

    const xResult = await previewExternalLink(
      "https://x.com/yetone/status/987654321",
      {
        assertDestination: allowAllDestinations,
        fetcher: xFetcher,
      },
    );
    expect(xResult.title).not.toContain("https://");
    expect(xResult.title).toContain("(autoresearch)");
    expect(xResult.fullTitle).not.toContain("https://");
    expect(xResult.fullTitle).toContain(
      "完整评测和对比数据都在这篇帖子里整理好了",
    );
  });

  it("stops reading HTML early once </head> or 64 KB is reached", async () => {
    let chunksRead = 0;
    let cancelled = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          chunksRead += 1;
          if (chunksRead === 1) {
            controller.enqueue(
              encoder.encode(
                "<html><head><title>Fast Head Title</title></head><body>",
              ),
            );
            return;
          }
          controller.enqueue(encoder.encode("x".repeat(32 * 1024)));
        },
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: 0 },
    );

    const fetcher = vi.fn(
      async () =>
        new Response(stream, {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );

    const result = await previewExternalLink("https://example.com/large", {
      assertDestination: allowAllDestinations,
      fetcher,
    });
    expect(result.title).toBe("Fast Head Title");
    expect(chunksRead).toBe(1);
    expect(cancelled).toBe(true);

    clearExternalLinkPreviewCache();

    let cappedChunks = 0;
    let cappedCancelled = false;
    const oversizedStream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          cappedChunks += 1;
          controller.enqueue(encoder.encode("a".repeat(32 * 1024)));
        },
        cancel() {
          cappedCancelled = true;
        },
      },
      { highWaterMark: 0 },
    );

    const cappedFetcher = vi.fn(
      async () =>
        new Response(oversizedStream, {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );

    const cappedResult = await previewExternalLink(
      "https://example.com/oversized",
      {
        assertDestination: allowAllDestinations,
        fetcher: cappedFetcher,
      },
    );
    expect(cappedResult.title).toBeNull();
    expect(cappedChunks).toBe(2);
    expect(cappedCancelled).toBe(true);
  });
});

import { describe, expect, it } from "vite-plus/test";
import {
  cleanPreviewTitle,
  extractHtmlMetadata,
  formatFxTwitterTitle,
  formatTwitterOEmbedTitle,
  formatYouTubeOEmbedTitle,
  isYouTubeHost,
  parseXStatusUrl,
} from "./extract-html-metadata";

describe("cleanPreviewTitle", () => {
  it("collapses whitespace and trims surrounding spaces", () => {
    expect(cleanPreviewTitle("  Hello \n\t  world  ")).toBe("Hello world");
  });

  it("rejects empty strings and anti-bot or generic error titles", () => {
    expect(cleanPreviewTitle("")).toBeNull();
    expect(cleanPreviewTitle("   \n\t ")).toBeNull();
    expect(cleanPreviewTitle("Just a moment...")).toBeNull();
    expect(cleanPreviewTitle("Attention Required! | Cloudflare")).toBeNull();
    expect(cleanPreviewTitle("Access Denied")).toBeNull();
    expect(cleanPreviewTitle("403 Forbidden")).toBeNull();
    expect(cleanPreviewTitle("404 Not Found")).toBeNull();
    expect(cleanPreviewTitle("502 Bad Gateway")).toBeNull();
    expect(cleanPreviewTitle("503 Service Unavailable")).toBeNull();
    expect(cleanPreviewTitle("Sign in")).toBeNull();
    expect(cleanPreviewTitle("Log in")).toBeNull();
  });

  it("rejects bare X/Twitter titles on X/Twitter hosts only", () => {
    expect(cleanPreviewTitle("X", "x.com")).toBeNull();
    expect(cleanPreviewTitle("Twitter", "mobile.twitter.com")).toBeNull();
    expect(cleanPreviewTitle("X", "example.com")).toBe("X");
  });

  it("truncates titles longer than 160 characters cleanly with an ellipsis", () => {
    const longTitle = "A".repeat(180);
    const cleaned = cleanPreviewTitle(longTitle);
    expect(cleaned).not.toBeNull();
    expect(Array.from(cleaned!).length).toBe(160);
    expect(cleaned!.endsWith("…")).toBe(true);
  });
});

describe("extractHtmlMetadata", () => {
  it("prefers og:title over twitter:title and <title>, and resolves relative favicons", () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Fallback Doc Title</title>
          <meta name="twitter:title" content="Twitter Title" />
          <meta property="og:title" content="OG Title &amp; Docs" />
          <meta property="og:site_name" content="Example Site" />
          <link rel="shortcut icon" href="/assets/favicon.ico" />
        </head>
        <body>
          <svg><title>SVG Icon Title</title></svg>
        </body>
      </html>
    `;

    expect(extractHtmlMetadata(html, "https://example.com/docs/intro")).toEqual(
      {
        title: "OG Title & Docs",
        siteName: "Example Site",
        faviconUrl: "https://example.com/assets/favicon.ico",
      },
    );
  });

  it("falls back to twitter:title then <title> and ignores unsafe favicon schemes", () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Just a moment..." />
          <meta name="twitter:title" content="Useful Twitter Card Title" />
          <link rel="icon" href="data:image/png;base64,AAAA" />
          <link rel="apple-touch-icon" href="https://cdn.example.com/apple.png" />
        </head>
      </html>
    `;

    expect(extractHtmlMetadata(html, "https://example.com/post")).toEqual({
      title: "Useful Twitter Card Title",
      siteName: null,
      faviconUrl: "https://cdn.example.com/apple.png",
    });

    const titleOnlyHtml = `
      <html>
        <head>
          <title>Plain Document Title</title>
          <link rel="icon" href="javascript:alert(1)" />
        </head>
        <body><title>Body Title Should Be Ignored</title></body>
      </html>
    `;
    expect(extractHtmlMetadata(titleOnlyHtml, "https://example.com/")).toEqual({
      title: "Plain Document Title",
      siteName: null,
      faviconUrl: null,
    });
  });

  it("rejects credentialed favicon URLs", () => {
    const html = `<head><title>Hi</title><link rel="icon" href="https://user:pass@example.com/fav.ico" /></head>`;
    expect(extractHtmlMetadata(html, "https://example.com/")).toEqual({
      title: "Hi",
      siteName: null,
      faviconUrl: null,
    });
  });
});

describe("X / Twitter helpers", () => {
  it("parses valid X/Twitter status URLs across supported hosts", () => {
    expect(
      parseXStatusUrl(
        new URL("https://x.com/yetone/status/2138421135159230594?s=20"),
      ),
    ).toEqual({ handle: "yetone", id: "2138421135159230594" });
    expect(
      parseXStatusUrl(new URL("https://mobile.twitter.com/jack/status/20")),
    ).toEqual({ handle: "jack", id: "20" });
    expect(
      parseXStatusUrl(new URL("https://fxtwitter.com/user_1/status/123456")),
    ).toEqual({ handle: "user_1", id: "123456" });
    expect(
      parseXStatusUrl(new URL("https://vxtwitter.com/user_1/status/123456")),
    ).toEqual({ handle: "user_1", id: "123456" });
    expect(parseXStatusUrl(new URL("https://x.com/home"))).toBeNull();
    expect(
      parseXStatusUrl(new URL("https://example.com/yetone/status/123")),
    ).toBeNull();
  });

  it("formats FxTwitter article titles and tweet summaries", () => {
    expect(
      formatFxTwitterTitle({
        tweet: {
          author: { screen_name: "yetone", name: "Yetone" },
          article: { title: "Deep Dive Into Agents" },
          text: "Ignored fallback text",
        },
      }),
    ).toEqual({
      title: "@yetone: Deep Dive Into Agents",
      siteName: "X",
      faviconUrl: "https://abs.twimg.com/favicons/twitter.3.ico",
    });

    const longText = "Hello\nworld ".repeat(20);
    const formatted = formatFxTwitterTitle({
      tweet: {
        author: { screen_name: "yetone" },
        text: longText,
      },
    });
    expect(formatted?.title?.startsWith("@yetone: Hello world")).toBe(true);
    expect(formatted?.title?.endsWith("…")).toBe(true);
    const charCount = Array.from(formatted?.title ?? "").length;
    expect(charCount).toBeGreaterThan(100);
    expect(charCount).toBeLessThanOrEqual(160);
    expect(formatted?.siteName).toBe("X");
  });

  it("formats Twitter oEmbed payloads cleanly", () => {
    expect(
      formatTwitterOEmbedTitle({
        author_name: "Ada Lovelace",
        html: '<blockquote class="twitter-tweet"><p lang="en">Shipping link previews<br>today!</p>&mdash; Ada</blockquote>',
      }),
    ).toEqual({
      title: "Ada Lovelace: Shipping link previews today!",
      siteName: "X",
      faviconUrl: "https://abs.twimg.com/favicons/twitter.3.ico",
    });
  });
});

describe("YouTube helpers", () => {
  it("recognizes YouTube hostnames and formats oEmbed responses", () => {
    expect(isYouTubeHost("youtube.com")).toBe(true);
    expect(isYouTubeHost("www.youtube.com")).toBe(true);
    expect(isYouTubeHost("m.youtube.com")).toBe(true);
    expect(isYouTubeHost("youtu.be")).toBe(true);
    expect(isYouTubeHost("notyoutube.com")).toBe(false);

    expect(
      formatYouTubeOEmbedTitle({
        title: "Building Fast Apps",
        provider_name: "YouTube",
      }),
    ).toEqual({
      title: "Building Fast Apps",
      siteName: "YouTube",
      faviconUrl: "https://www.youtube.com/favicon.ico",
    });
  });
});

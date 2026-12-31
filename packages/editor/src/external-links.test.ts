import { describe, expect, it } from "vite-plus/test";
import {
  findExternalLinks,
  hasExternalLinks,
  isAllowedEditorLinkHref,
  matchExternalLinkAtStart,
  normalizeExternalLinkUrl,
  parseExternalLinks,
  resolveSafeLinkNavigation,
} from "./external-links";

describe("normalizeExternalLinkUrl", () => {
  it("accepts http, https, and bare www URLs", () => {
    expect(normalizeExternalLinkUrl("https://example.com/docs")).toBe(
      "https://example.com/docs",
    );
    expect(normalizeExternalLinkUrl("http://localhost:3000/tasks")).toBe(
      "http://localhost:3000/tasks",
    );
    expect(normalizeExternalLinkUrl("http://127.0.0.1:8080/api")).toBe(
      "http://127.0.0.1:8080/api",
    );
    expect(normalizeExternalLinkUrl("http://[::1]:3000/")).toBe(
      "http://[::1]:3000/",
    );
    expect(normalizeExternalLinkUrl("www.github.com/org/repo")).toBe(
      "https://www.github.com/org/repo",
    );
    expect(normalizeExternalLinkUrl("WWW.Example.COM/Path?a=1#top")).toBe(
      "https://www.example.com/Path?a=1#top",
    );
  });

  it("rejects empty strings, unsafe schemes, protocol-relative URLs, credentials, and invalid hosts", () => {
    const rejected = [
      "",
      "   ",
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "ftp://example.com/file.zip",
      "//example.com/path",
      "http://user:pass@example.com",
      "https://user@example.com/docs",
      "https://@example.com",
      "www.",
      "www.foo",
      "www.foo.",
      "www..com",
      "https://",
      "https://.",
      "https://..",
      "https://example..com",
      "https://-bad.example.com",
      "https://example.com/has space",
      "https://example.com/\tfoo",
      "example.com",
      "README.md",
    ];

    for (const candidate of rejected) {
      expect(normalizeExternalLinkUrl(candidate), candidate).toBeNull();
    }
  });
});

describe("isAllowedEditorLinkHref", () => {
  it("allows safe http/https, mailto, and relative URLs", () => {
    const allowed = [
      "https://example.com/docs",
      "http://localhost:5173/dashboard",
      "mailto:team@example.com",
      "mailto:team@example.com?subject=Hello",
      "/dashboard/workspace/w1",
      "#section-1",
      "?tab=activity",
    ];

    for (const href of allowed) {
      expect(isAllowedEditorLinkHref(href), href).toBe(true);
    }
  });

  it("rejects unsafe schemes, obfuscation, credentials, protocol-relative URLs, and blanks", () => {
    const blocked = [
      "",
      "   ",
      "javascript:alert(1)",
      "java\tscript:alert(1)",
      "\u0001javascript:alert(1)",
      "data:text/html,hi",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "ftp://example.com",
      "//evil.example.com",
      "/\\evil.example.com",
      "http://user:pass@example.com",
      "mailto:",
      "www.example.com",
    ];

    for (const href of blocked) {
      expect(isAllowedEditorLinkHref(href), href).toBe(false);
    }
  });
});

describe("resolveSafeLinkNavigation", () => {
  it("classifies external, native, and blocked hrefs", () => {
    expect(resolveSafeLinkNavigation("https://example.com/docs")).toEqual({
      kind: "external",
      href: "https://example.com/docs",
    });
    expect(resolveSafeLinkNavigation("mailto:team@example.com")).toEqual({
      kind: "native",
      href: "mailto:team@example.com",
    });
    expect(resolveSafeLinkNavigation("/dashboard")).toEqual({
      kind: "native",
      href: "/dashboard",
    });
    expect(resolveSafeLinkNavigation("#details")).toEqual({
      kind: "native",
      href: "#details",
    });
    expect(resolveSafeLinkNavigation("?filter=open")).toEqual({
      kind: "native",
      href: "?filter=open",
    });

    for (const blocked of [
      null,
      undefined,
      "",
      "   ",
      "//evil.com",
      "javascript:alert(1)",
      "http://user:pass@example.com",
      "data:text/html,test",
      "www.example.com",
    ]) {
      expect(resolveSafeLinkNavigation(blocked)).toEqual({ kind: "blocked" });
    }
  });
});

describe("findExternalLinks, matchExternalLinkAtStart, parseExternalLinks, hasExternalLinks", () => {
  it("matches CJK-adjacent URLs without preceding whitespace and stops before CJK text and punctuation", () => {
    expect(
      findExternalLinks(
        "参考https://example.com/docs查看，以及看www.github.com/org/repo。",
      ),
    ).toEqual([
      {
        text: "https://example.com/docs",
        href: "https://example.com/docs",
        start: 2,
        end: 26,
      },
      {
        text: "www.github.com/org/repo",
        href: "https://www.github.com/org/repo",
        start: 32,
        end: 55,
      },
    ]);

    expect(
      findExternalLinks("地址（https://example.com/a?x=1&y=2#top）已完成"),
    ).toEqual([
      {
        text: "https://example.com/a?x=1&y=2#top",
        href: "https://example.com/a?x=1&y=2#top",
        start: 3,
        end: 36,
      },
    ]);
  });

  it("preserves percent-encoded UTF-8 sequences and balanced parentheses while stripping trailing punctuation", () => {
    expect(
      findExternalLinks(
        "See (https://en.wikipedia.org/wiki/Rust_(programming_language)). Also https://example.com/%E4%B8%AD%E6%96%87?a=1&b=2#top!",
      ),
    ).toEqual([
      {
        text: "https://en.wikipedia.org/wiki/Rust_(programming_language)",
        href: "https://en.wikipedia.org/wiki/Rust_(programming_language)",
        start: 5,
        end: 62,
      },
      {
        text: "https://example.com/%E4%B8%AD%E6%96%87?a=1&b=2#top",
        href: "https://example.com/%E4%B8%AD%E6%96%87?a=1&b=2#top",
        start: 70,
        end: 120,
      },
    ]);
  });

  it("ignores mid-word matches, plain filenames, bare domains, and credentialed URLs", () => {
    expect(
      findExternalLinks(
        "foohttps://example.com mywww.example.com sub.www.example.com task-title.tsx README.md v1.2.3 foo.bar http://user:pass@www.example.com",
      ),
    ).toEqual([]);
    expect(hasExternalLinks("Fix task-title.tsx for v1.2.3")).toBe(false);
  });

  it("matches https://www.example.com once as a single URL", () => {
    expect(findExternalLinks("Visit https://www.example.com/docs.")).toEqual([
      {
        text: "https://www.example.com/docs",
        href: "https://www.example.com/docs",
        start: 6,
        end: 34,
      },
    ]);
  });

  it("matches strictly at index 0 with matchExternalLinkAtStart", () => {
    expect(matchExternalLinkAtStart("https://example.com/docs查看")).toEqual({
      text: "https://example.com/docs",
      href: "https://example.com/docs",
    });
    expect(matchExternalLinkAtStart("www.example.com/a).")).toEqual({
      text: "www.example.com/a",
      href: "https://www.example.com/a",
    });
    expect(matchExternalLinkAtStart(" https://example.com")).toBeNull();
    expect(matchExternalLinkAtStart("http://user:pass@example.com")).toBeNull();
  });

  it("splits text into alternating text and link segments", () => {
    expect(parseExternalLinks("No links here")).toEqual([
      { kind: "text", text: "No links here" },
    ]);
    expect(parseExternalLinks("")).toEqual([]);
    expect(parseExternalLinks("看https://example.com/a。")).toEqual([
      { kind: "text", text: "看" },
      {
        kind: "link",
        text: "https://example.com/a",
        href: "https://example.com/a",
      },
      { kind: "text", text: "。" },
    ]);
    expect(hasExternalLinks("看https://example.com/a。")).toBe(true);
  });
});

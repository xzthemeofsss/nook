import { describe, expect, it } from "vite-plus/test";
import {
  formatConciseLinkTitle,
  stripBrandAffixes,
  truncateVisual,
} from "./format-link-title";

describe("truncateVisual", () => {
  it("keeps short ASCII and CJK strings intact within the visual unit budget", () => {
    expect(truncateVisual("Hello world", 52)).toBe("Hello world");
    expect(truncateVisual("这是一个简短的中文标题", 52)).toBe(
      "这是一个简短的中文标题",
    );
  });

  it("counts CJK, full-width, and emoji characters as 2 units and ASCII as 1 unit", () => {
    // 26 CJK chars = 52 units -> fits exactly without truncation.
    const exact26Cjk = "一二三四五六七八九十一二三四五六七八九十一二三四五六";
    expect(truncateVisual(exact26Cjk, 52)).toBe(exact26Cjk);

    // 27 CJK chars = 54 units -> truncates to 25 CJK chars (50 units) + "…" (1 unit).
    const cjk27 = `${exact26Cjk}七`;
    expect(truncateVisual(cjk27, 52)).toBe(
      "一二三四五六七八九十一二三四五六七八九十一二三四五…",
    );

    // Emoji counts as 2 units.
    expect(truncateVisual("🚀🔥✨🎉💡🚀", 10)).toBe("🚀🔥✨🎉…");
  });

  it("avoids splitting ASCII words mid-word when a whitespace boundary exists within the last 8 chars", () => {
    const text =
      "Building reliable distributed systems with Rust microservices";
    const truncated = truncateVisual(text, 52);
    expect(truncated).toBe("Building reliable distributed systems with Rust…");
  });

  it("trims trailing spaces and open punctuation before appending ellipsis", () => {
    expect(truncateVisual("Project Roadmap (Q4 Planning Details)", 19)).toBe(
      "Project Roadmap…",
    );
    expect(truncateVisual("系统架构设计（第一阶段详细说明与评审）", 15)).toBe(
      "系统架构设计…",
    );
  });
});

describe("stripBrandAffixes", () => {
  it("strips well-known site brand suffixes across Chinese and English platforms", () => {
    expect(stripBrandAffixes("React 19 并发渲染解析 - 知乎")).toBe(
      "React 19 并发渲染解析",
    );
    expect(
      stripBrandAffixes("深入理解 Rust 异步运行时 - 知乎专栏 - 知乎"),
    ).toBe("深入理解 Rust 异步运行时");
    expect(stripBrandAffixes("Vite 6 升级实践 - 掘金")).toBe("Vite 6 升级实践");
    expect(stripBrandAffixes("效率工具年度推荐 - 少数派")).toBe(
      "效率工具年度推荐",
    );
    expect(stripBrandAffixes("自托管项目管理工具讨论 - V2EX")).toBe(
      "自托管项目管理工具讨论",
    );
    expect(
      stripBrandAffixes("【中字】AI Agent 实战指南_哔哩哔哩_bilibili"),
    ).toBe("【中字】AI Agent 实战指南");
    expect(stripBrandAffixes("Nook 产品路线图 - 飞书云文档")).toBe(
      "Nook 产品路线图",
    );
    expect(stripBrandAffixes("Q3 Launch Plan - Lark Docs")).toBe(
      "Q3 Launch Plan",
    );
    expect(stripBrandAffixes("Architecture Handbook | Notion")).toBe(
      "Architecture Handbook",
    );
    expect(stripBrandAffixes("Design System Tokens – Figma")).toBe(
      "Design System Tokens",
    );
    expect(stripBrandAffixes("NOK-24 Smart Link Previews — Linear")).toBe(
      "NOK-24 Smart Link Previews",
    );
    expect(stripBrandAffixes("Array.prototype.map() - MDN Web Docs")).toBe(
      "Array.prototype.map()",
    );
    expect(stripBrandAffixes("TypeScript - Wikipedia")).toBe("TypeScript");
    expect(stripBrandAffixes("人工智能 - 维基百科，自由的百科全书")).toBe(
      "人工智能",
    );
    expect(stripBrandAffixes("Building Fast Apps - YouTube")).toBe(
      "Building Fast Apps",
    );
  });

  it("strips generic trailing and leading siteName while protecting very short titles", () => {
    expect(stripBrandAffixes("Deploy Guide | Acme Cloud", "Acme Cloud")).toBe(
      "Deploy Guide",
    );
    expect(stripBrandAffixes("Acme Cloud :: Deploy Guide", "Acme Cloud")).toBe(
      "Deploy Guide",
    );
    expect(stripBrandAffixes("API Reference_Acme", "Acme")).toBe(
      "API Reference",
    );
    // Remaining title "Hi" is too short (< 4 units), so keep the original title.
    expect(stripBrandAffixes("Hi - GitHub", "GitHub")).toBe("Hi - GitHub");
    expect(stripBrandAffixes("API - Acme", "Acme")).toBe("API - Acme");
  });
});

describe("formatConciseLinkTitle", () => {
  it("formats GitHub repos, issues, PRs, discussions, commits, releases, and files", () => {
    expect(
      formatConciseLinkTitle({
        url: new URL("https://github.com/usekaneo/kaneo"),
        rawTitle: "GitHub - usekaneo/kaneo: Open source project management",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo",
      fullTitle: "usekaneo/kaneo: Open source project management",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL("https://github.com/usekaneo/kaneo/issues/42"),
        rawTitle:
          "Fix memory leak in background worker · Issue #42 · usekaneo/kaneo · GitHub",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo#42 Fix memory leak in background…",
      fullTitle: "usekaneo/kaneo#42 Fix memory leak in background worker",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL("https://github.com/usekaneo/kaneo/pull/128"),
        rawTitle:
          "Add smart link previews by alice · Pull Request #128 · usekaneo/kaneo · GitHub",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo#128 Add smart link previews",
      fullTitle: "usekaneo/kaneo#128 Add smart link previews",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL("https://github.com/usekaneo/kaneo/discussions/19"),
        rawTitle:
          "RFC: Plugin architecture · usekaneo/kaneo · Discussion #19 · GitHub",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo#19 RFC: Plugin architecture",
      fullTitle: "usekaneo/kaneo#19 RFC: Plugin architecture",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL(
          "https://github.com/usekaneo/kaneo/commit/abcdef1234567890abcdef1234567890abcdef12",
        ),
        rawTitle: "feat: add link templates · usekaneo/kaneo@abcdef1 · GitHub",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo@abcdef1 feat: add link templates",
      fullTitle: "usekaneo/kaneo@abcdef1 feat: add link templates",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL("https://github.com/usekaneo/kaneo/releases/tag/v2.4.0"),
        rawTitle: "Release v2.4.0 · usekaneo/kaneo · GitHub",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo v2.4.0",
      fullTitle: "Release v2.4.0 · usekaneo/kaneo",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL(
          "https://github.com/usekaneo/kaneo/blob/main/apps/api/src/external-link/index.ts",
        ),
        rawTitle: "kaneo/apps/api/src/external-link/index.ts at main · GitHub",
        siteName: "GitHub",
      }),
    ).toEqual({
      title: "usekaneo/kaneo: index.ts",
      fullTitle: "kaneo/apps/api/src/external-link/index.ts at main",
    });
  });

  it("formats GitLab issues and merge requests on gitlab.com and self-hosted hosts", () => {
    expect(
      formatConciseLinkTitle({
        url: new URL("https://gitlab.com/acme/backend/-/issues/73"),
        rawTitle:
          "Fix webhook retry loop (#73) · Issues · Acme / Backend · GitLab",
        siteName: "GitLab",
      }),
    ).toEqual({
      title: "backend#73 Fix webhook retry loop",
      fullTitle: "backend#73 Fix webhook retry loop",
    });

    expect(
      formatConciseLinkTitle({
        url: new URL(
          "https://git.internal.example/platform/web-app/-/merge_requests/19",
        ),
        rawTitle:
          "Support keyboard navigation (!19) · Merge requests · Platform / Web App · GitLab",
        siteName: "GitLab",
      }),
    ).toEqual({
      title: "web-app!19 Support keyboard navigation",
      fullTitle: "web-app!19 Support keyboard navigation",
    });
  });

  it("cleans embedded URLs and dangling punctuation from X tweets and keeps X article titles concise", () => {
    const withEmbeddedUrl = formatConciseLinkTitle({
      url: new URL("https://x.com/yetone/status/123456"),
      rawTitle:
        "@yetone: 刚刚试了一下 (autoresearch / https://github.com/karpathy/autoresearch) 效果太强了（https://t.co/abc123）",
      siteName: "X",
    });
    expect(withEmbeddedUrl.fullTitle).toBe(
      "@yetone: 刚刚试了一下 (autoresearch) 效果太强了",
    );
    expect(withEmbeddedUrl.title).toBe(
      "@yetone: 刚刚试了一下 (autoresearch) 效果太强了",
    );

    const longChineseTweet = formatConciseLinkTitle({
      url: new URL("https://x.com/yetone/status/789"),
      rawTitle:
        "@yetone: 刚刚开源了一个轻量级工具，用来自动整理项目笔记。它支持很多插件和快捷键，欢迎大家试用并提出建议。",
      siteName: "X",
    });
    expect(longChineseTweet.title).toBe(
      "@yetone: 刚刚开源了一个轻量级工具，用来自动整理项目…",
    );
    expect(longChineseTweet.fullTitle).toBe(
      "@yetone: 刚刚开源了一个轻量级工具，用来自动整理项目笔记。它支持很多插件和快捷键，欢迎大家试用并提出建议。",
    );

    const conciseFirstSentence = formatConciseLinkTitle({
      url: new URL("https://x.com/ada/status/999"),
      rawTitle:
        "@ada: 我们终于上线了智能外链预览功能。接下来还会继续优化多站点模板与卡片渲染性能，敬请期待更多更新。",
      siteName: "X",
    });
    expect(conciseFirstSentence.title).toBe(
      "@ada: 我们终于上线了智能外链预览功能",
    );
    expect(conciseFirstSentence.fullTitle).toContain("敬请期待更多更新");

    const xArticle = formatConciseLinkTitle({
      url: new URL("https://x.com/yetone/status/555"),
      rawTitle:
        "@yetone: Deep Dive Into Building Fast Autonomous Coding Agents",
      siteName: "X",
    });
    expect(xArticle.title).toBe(
      "@yetone: Deep Dive Into Building Fast Autonomous…",
    );
    expect(xArticle.fullTitle).toBe(
      "@yetone: Deep Dive Into Building Fast Autonomous Coding Agents",
    );
  });

  it("strips brand suffixes and truncates generic sites while preserving fullTitle", () => {
    const youtube = formatConciseLinkTitle({
      url: new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
      rawTitle:
        "How We Rebuilt Our Distributed Query Engine From Scratch in Rust - YouTube",
      siteName: "YouTube",
    });
    expect(youtube.title).toBe(
      "How We Rebuilt Our Distributed Query Engine From…",
    );
    expect(youtube.fullTitle).toBe(
      "How We Rebuilt Our Distributed Query Engine From Scratch in Rust",
    );

    const bilibili = formatConciseLinkTitle({
      url: new URL("https://www.bilibili.com/video/BV1xx411c7mD"),
      rawTitle: "从零手写一个现代浏览器排版引擎原理剖析_哔哩哔哩_bilibili",
      siteName: "哔哩哔哩",
    });
    expect(bilibili.title).toBe("从零手写一个现代浏览器排版引擎原理剖析");
    expect(bilibili.fullTitle).toBe("从零手写一个现代浏览器排版引擎原理剖析");
  });
});

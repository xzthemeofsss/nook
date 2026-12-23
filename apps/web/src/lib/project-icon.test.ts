import { describe, expect, it } from "vite-plus/test";
import {
  DEFAULT_PROJECT_ICON,
  extractSingleEmoji,
  formatProjectIcon,
  getProjectIconColorCss,
  getProjectIconLabel,
  isDefaultProjectIcon,
  parseProjectIcon,
} from "./project-icon";

describe("parseProjectIcon", () => {
  it("falls back to Layout for empty, null, or unrecognized icon names", () => {
    expect(parseProjectIcon(null)).toEqual({
      kind: "lucide",
      name: DEFAULT_PROJECT_ICON,
      color: null,
    });
    expect(parseProjectIcon("")).toEqual({
      kind: "lucide",
      name: DEFAULT_PROJECT_ICON,
      color: null,
    });
    expect(parseProjectIcon("UnknownIcon")).toEqual({
      kind: "lucide",
      name: DEFAULT_PROJECT_ICON,
      color: null,
    });
    expect(parseProjectIcon("Rocket:notacolor")).toEqual({
      kind: "lucide",
      name: DEFAULT_PROJECT_ICON,
      color: null,
    });
  });

  it("parses plain and colored Lucide icons", () => {
    expect(parseProjectIcon("Rocket")).toEqual({
      kind: "lucide",
      name: "Rocket",
      color: null,
    });
    expect(parseProjectIcon("Rocket:blue")).toEqual({
      kind: "lucide",
      name: "Rocket",
      color: "blue",
    });
    expect(parseProjectIcon("NotebookPen:emerald")).toEqual({
      kind: "lucide",
      name: "NotebookPen",
      color: "emerald",
    });
  });

  it("parses single emojis including ZWJ sequences, flags, and emoji: prefix", () => {
    expect(parseProjectIcon("🚀")).toEqual({ kind: "emoji", emoji: "🚀" });
    expect(parseProjectIcon("emoji:🔥")).toEqual({
      kind: "emoji",
      emoji: "🔥",
    });
    expect(parseProjectIcon("👨‍👩‍👧‍👦")).toEqual({
      kind: "emoji",
      emoji: "👨‍👩‍👧‍👦",
    });
    expect(parseProjectIcon("🇨🇳")).toEqual({ kind: "emoji", emoji: "🇨🇳" });
    expect(parseProjectIcon("1️⃣")).toEqual({ kind: "emoji", emoji: "1️⃣" });
  });

  it("rejects multi-grapheme strings and plain text as emojis", () => {
    expect(extractSingleEmoji("🚀🔥")).toBeNull();
    expect(extractSingleEmoji("hello")).toBeNull();
    expect(extractSingleEmoji("日记")).toBeNull();
    expect(parseProjectIcon("🚀🔥")).toEqual({
      kind: "lucide",
      name: DEFAULT_PROJECT_ICON,
      color: null,
    });
  });
});

describe("formatProjectIcon & helpers", () => {
  it("round-trips icons, colored icons, and emojis", () => {
    expect(
      formatProjectIcon({ kind: "lucide", name: "Rocket", color: null }),
    ).toBe("Rocket");
    expect(
      formatProjectIcon({ kind: "lucide", name: "Rocket", color: "violet" }),
    ).toBe("Rocket:violet");
    expect(formatProjectIcon({ kind: "emoji", emoji: "🐝" })).toBe("🐝");
  });

  it("detects default project icon accurately", () => {
    expect(isDefaultProjectIcon(null)).toBe(true);
    expect(isDefaultProjectIcon("Layout")).toBe(true);
    expect(isDefaultProjectIcon("Layout:blue")).toBe(false);
    expect(isDefaultProjectIcon("Rocket")).toBe(false);
    expect(isDefaultProjectIcon("🐝")).toBe(false);
  });

  it("returns CSS variables for colors and readable labels", () => {
    expect(getProjectIconColorCss("blue")).toBe("var(--color-blue-500)");
    expect(getProjectIconColorCss(null)).toBeUndefined();
    expect(getProjectIconLabel("Rocket:blue")).toBe("Rocket");
    expect(getProjectIconLabel("🐝")).toBe("🐝");
    expect(getProjectIconLabel(null)).toBe("Layout");
  });
});

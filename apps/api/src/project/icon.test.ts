import { describe, expect, it } from "vite-plus/test";
import {
  buildProjectIconUrl,
  extractProjectIconId,
  isUploadedProjectIconUrl,
} from "./icon";

describe("project icon url helpers", () => {
  it("builds and recognizes valid uploaded project icon URLs", () => {
    const url = buildProjectIconUrl("abc123");
    expect(url).toBe("/api/project/icon/abc123");
    expect(extractProjectIconId(url)).toBe("abc123");
    expect(isUploadedProjectIconUrl(url)).toBe(true);
  });

  it("rejects traversal, query strings, empty ids, and non-image icons", () => {
    expect(isUploadedProjectIconUrl("/api/project/icon/")).toBe(false);
    expect(isUploadedProjectIconUrl("/api/project/icon/a/b")).toBe(false);
    expect(isUploadedProjectIconUrl("/api/project/icon/a?v=1")).toBe(false);
    expect(isUploadedProjectIconUrl("/api/project/icon/a#hash")).toBe(false);
    expect(isUploadedProjectIconUrl("Rocket:blue")).toBe(false);
    expect(isUploadedProjectIconUrl("🚀")).toBe(false);
    expect(isUploadedProjectIconUrl(null)).toBe(false);
  });
});

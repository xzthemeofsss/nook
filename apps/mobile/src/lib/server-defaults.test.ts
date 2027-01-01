import { describe, expect, it } from "vite-plus/test";
import {
  CLOUD_URL,
  DEFAULT_SERVER_URL,
  initialSelfHostedUrl,
  initialSignInMode,
  normalizeServerUrl,
  suggestedSelfHostedServers,
} from "./server-defaults";

describe("server-defaults", () => {
  it("normalizes server URLs consistently", () => {
    expect(normalizeServerUrl("nook.neight.site/")).toBe(
      "https://nook.neight.site",
    );
    expect(normalizeServerUrl("https://nook.neight.site/api/")).toBe(
      "https://nook.neight.site",
    );
  });

  it("defaults to self-hosted mode unless the last server was cloud", () => {
    expect(initialSignInMode(null)).toBe("self");
    expect(initialSignInMode(undefined)).toBe("self");
    expect(initialSignInMode("https://nook.neight.site")).toBe("self");
    expect(initialSignInMode(CLOUD_URL)).toBe("cloud");
  });

  it("picks the last self-hosted server or falls back to Nook default", () => {
    expect(initialSelfHostedUrl(null)).toBe(DEFAULT_SERVER_URL);
    expect(initialSelfHostedUrl(CLOUD_URL)).toBe(DEFAULT_SERVER_URL);
    expect(initialSelfHostedUrl("https://custom.example")).toBe(
      "https://custom.example",
    );
  });

  it("deduplicates suggested servers and excludes cloud", () => {
    expect(
      suggestedSelfHostedServers(
        [CLOUD_URL, "https://other.example", DEFAULT_SERVER_URL],
        DEFAULT_SERVER_URL,
      ),
    ).toEqual([DEFAULT_SERVER_URL, "https://other.example"]);
  });
});

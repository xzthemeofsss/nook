import { describe, expect, it } from "vite-plus/test";
import { type ApiKeyUsageRow, evaluateApiKeyUsage } from "./api-key-usage";
import { effectiveApiKeyUsageRow } from "./verify-api-key";

const now = new Date("2026-12-28T07:00:00.000Z");

function row(overrides: Partial<ApiKeyUsageRow> = {}): ApiKeyUsageRow {
  return {
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    lastRefillAt: null,
    lastRequest: new Date(now.getTime() - 10_000),
    rateLimitWindowStart: new Date(now.getTime() - 10_000),
    rateLimitEnabled: true,
    rateLimitMax: 100,
    rateLimitTimeWindow: 60_000,
    refillAmount: null,
    refillInterval: null,
    remaining: null,
    requestCount: 100,
    ...overrides,
  };
}

describe("effectiveApiKeyUsageRow", () => {
  it("disables per-key rate limiting on self-hosted instances even for existing keys", () => {
    const effective = effectiveApiKeyUsageRow(row(), false);
    expect(effective.rateLimitEnabled).toBe(false);
    expect(evaluateApiKeyUsage(effective, now, true)).toMatchObject({
      status: "valid",
      rateLimit: null,
    });
  });

  it("preserves per-key rate limiting in cloud mode", () => {
    const effective = effectiveApiKeyUsageRow(row(), true);
    expect(effective.rateLimitEnabled).toBe(true);
    expect(evaluateApiKeyUsage(effective, now, true)).toMatchObject({
      status: "rate_limited",
      limit: 100,
    });
  });
});

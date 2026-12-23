import { createHmac } from "node:crypto";
import { describe, expect, it } from "vite-plus/test";
import { verifyT3CodeWebhookAuth } from "./verify-signature";

describe("verifyT3CodeWebhookAuth", () => {
  const payload = new TextEncoder().encode(
    JSON.stringify({ t3ThreadId: "thread-1", t3Status: "running" }),
  );
  const secret = "t3-sync-secret-value";

  it("rejects when secret is not configured", () => {
    expect(
      verifyT3CodeWebhookAuth({
        rawBody: payload,
        secret: undefined,
        signatureHeader: undefined,
        authorizationHeader: "Bearer anything",
      }),
    ).toBe(false);
  });

  it("accepts valid HMAC-SHA256 signature", () => {
    const sig = createHmac("sha256", secret).update(payload).digest("hex");
    expect(
      verifyT3CodeWebhookAuth({
        rawBody: payload,
        secret,
        signatureHeader: `sha256=${sig}`,
        authorizationHeader: undefined,
      }),
    ).toBe(true);
  });

  it("rejects tampered HMAC-SHA256 signature", () => {
    const sig = createHmac("sha256", "wrong-secret")
      .update(payload)
      .digest("hex");
    expect(
      verifyT3CodeWebhookAuth({
        rawBody: payload,
        secret,
        signatureHeader: `sha256=${sig}`,
        authorizationHeader: undefined,
      }),
    ).toBe(false);
  });

  it("accepts matching Bearer token and rejects mismatched one", () => {
    expect(
      verifyT3CodeWebhookAuth({
        rawBody: payload,
        secret,
        signatureHeader: undefined,
        authorizationHeader: `Bearer ${secret}`,
      }),
    ).toBe(true);

    expect(
      verifyT3CodeWebhookAuth({
        rawBody: payload,
        secret,
        signatureHeader: undefined,
        authorizationHeader: "Bearer wrong-token",
      }),
    ).toBe(false);
  });
});

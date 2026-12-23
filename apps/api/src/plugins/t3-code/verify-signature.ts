import { createHmac, timingSafeEqual } from "node:crypto";

function safeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) return false;
  return timingSafeEqual(aBuf, bBuf);
}

/**
 * Verifies an inbound T3 Code sync webhook request.
 * Accepts either:
 * - `X-T3-Code-Signature-256: sha256=<hex>` (HMAC-SHA256 over exact raw bytes)
 * - `Authorization: Bearer <secret>` (timing-safe comparison)
 * Always returns false if no secret is configured on the integration.
 */
export function verifyT3CodeWebhookAuth({
  rawBody,
  secret,
  signatureHeader,
  authorizationHeader,
}: {
  rawBody: Uint8Array;
  secret: string | undefined;
  signatureHeader: string | undefined;
  authorizationHeader: string | undefined;
}): boolean {
  if (!secret || secret.trim().length === 0) return false;

  if (signatureHeader) {
    const match = /^sha256=([\da-f]{64})$/i.exec(signatureHeader.trim());
    const digest = match?.[1];
    if (!digest) return false;
    const received = Buffer.from(digest, "hex");
    const expected = createHmac("sha256", secret).update(rawBody).digest();
    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    );
  }

  if (authorizationHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
    const token = match?.[1]?.trim();
    if (!token) return false;
    return safeStringEqual(token, secret);
  }

  return false;
}

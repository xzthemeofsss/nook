import { describe, expect, it } from "vite-plus/test";
import {
  canUseSingleUserSession,
  isSingleUserAuthFallbackPath,
  isTrustedPrivateIp,
  parseSingleUserEmail,
} from "./single-user-session-policy";

describe("single-user private-network session boundary", () => {
  describe("parseSingleUserEmail", () => {
    it("returns normalized email when configured for self-hosted instances", () => {
      expect(
        parseSingleUserEmail({
          NOOK_SINGLE_USER_EMAIL: "  User@Example.COM ",
        }),
      ).toBe("user@example.com");
    });

    it("returns null when unset, blank, invalid, or running in cloud mode", () => {
      expect(parseSingleUserEmail({})).toBeNull();
      expect(
        parseSingleUserEmail({ NOOK_SINGLE_USER_EMAIL: "   " }),
      ).toBeNull();
      expect(
        parseSingleUserEmail({ NOOK_SINGLE_USER_EMAIL: "not-an-email" }),
      ).toBeNull();
      expect(
        parseSingleUserEmail({
          KANEO_CLOUD: "true",
          NOOK_SINGLE_USER_EMAIL: "user@example.com",
        }),
      ).toBeNull();
    });
  });

  describe("isTrustedPrivateIp", () => {
    it.each([
      "127.0.0.1",
      "10.0.0.42",
      "172.16.0.1",
      "172.31.255.254",
      "192.168.31.137",
      "100.64.0.1",
      "100.101.204.79",
      "100.127.255.254",
      "::1",
      "fd7a:115c:a1e0::1",
      "fe80::1",
      "::ffff:192.168.31.10",
      "::ffff:100.101.204.79",
    ])("accepts private/Tailscale address %s", (ip) => {
      expect(isTrustedPrivateIp(ip)).toBe(true);
    });

    it.each([
      "",
      "not-an-ip",
      "1.1.1.1",
      "8.8.8.8",
      "100.63.255.255",
      "100.128.0.1",
      "172.15.255.255",
      "172.32.0.1",
      "192.169.0.1",
      "2001:4860:4860::8888",
      "::ffff:8.8.8.8",
    ])("rejects non-private or malformed address %s", (ip) => {
      expect(isTrustedPrivateIp(ip)).toBe(false);
    });
  });

  describe("isSingleUserAuthFallbackPath", () => {
    it.each([
      "/api/auth/get-session",
      "/auth/get-session",
      "/api/auth/organization/list",
      "/api/auth/organization/get-full-organization",
      "/api/auth/organization/set-active",
      "/api/auth/update-user",
      "/api/auth/list-sessions",
      "/api/auth/api-key/list",
    ])("allows session-backed auth path %s", (pathname) => {
      expect(isSingleUserAuthFallbackPath(pathname)).toBe(true);
    });

    it.each([
      "/api/auth/sign-in/email",
      "/api/auth/sign-up/email",
      "/api/auth/sign-out",
      "/api/auth/oauth2/callback/custom",
      "/api/auth/callback/github",
      "/api/auth/forget-password",
      "/api/auth/request-password-reset",
      "/api/auth/reset-password",
      "/api/auth/verify-email",
      "/api/auth/email-otp/send-verification-otp",
      "/api/auth/magic-link/verify",
      "/api/task/list",
    ])("skips explicit auth-flow or non-auth path %s", (pathname) => {
      expect(isSingleUserAuthFallbackPath(pathname)).toBe(false);
    });
  });

  describe("canUseSingleUserSession", () => {
    const enabledEnv: NodeJS.ProcessEnv = {
      NOOK_SINGLE_USER_EMAIL: "owner@example.com",
    };

    it("allows unauthenticated requests from private and Tailscale IPs", () => {
      const headers = new Headers({ "x-kaneo-client-ip": "192.168.31.20" });
      expect(canUseSingleUserSession(headers, enabledEnv)).toBe(
        "owner@example.com",
      );

      const tailscaleHeaders = new Headers({
        "x-kaneo-client-ip": "100.101.204.79",
      });
      expect(canUseSingleUserSession(tailscaleHeaders, enabledEnv)).toBe(
        "owner@example.com",
      );
    });

    it("allows in-process requests without a socket peer header", () => {
      expect(canUseSingleUserSession(new Headers(), enabledEnv)).toBe(
        "owner@example.com",
      );
    });

    it("rejects requests from public IPs", () => {
      const headers = new Headers({ "x-kaneo-client-ip": "203.0.113.42" });
      expect(canUseSingleUserSession(headers, enabledEnv)).toBeNull();
    });

    it("never falls back when explicit Authorization or x-api-key headers are sent", () => {
      const bearerHeaders = new Headers({
        "x-kaneo-client-ip": "192.168.31.20",
        authorization: "Bearer invalid-token",
      });
      expect(canUseSingleUserSession(bearerHeaders, enabledEnv)).toBeNull();

      const basicHeaders = new Headers({
        "x-kaneo-client-ip": "192.168.31.20",
        authorization: "Basic dGVzdDp0ZXN0",
      });
      expect(canUseSingleUserSession(basicHeaders, enabledEnv)).toBeNull();

      const apiKeyHeaders = new Headers({
        "x-kaneo-client-ip": "192.168.31.20",
        "x-api-key": "kaneo_key",
      });
      expect(canUseSingleUserSession(apiKeyHeaders, enabledEnv)).toBeNull();
    });
  });
});

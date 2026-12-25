import { BlockList, isIP } from "node:net";
import { readClientIp } from "./client-ip";

const TRUSTED_PRIVATE_RANGES = (() => {
  const list = new BlockList();
  list.addSubnet("127.0.0.0", 8, "ipv4");
  list.addSubnet("10.0.0.0", 8, "ipv4");
  list.addSubnet("172.16.0.0", 12, "ipv4");
  list.addSubnet("192.168.0.0", 16, "ipv4");
  // Tailscale / RFC 6598 CGNAT range.
  list.addSubnet("100.64.0.0", 10, "ipv4");
  list.addSubnet("169.254.0.0", 16, "ipv4");
  list.addAddress("::1", "ipv6");
  list.addSubnet("fc00::", 7, "ipv6");
  list.addSubnet("fe80::", 10, "ipv6");
  return list;
})();

const EXCLUDED_AUTH_PATH_PREFIXES = [
  "/auth/sign-in",
  "/auth/sign-up",
  "/auth/sign-out",
  "/auth/oauth2",
  "/auth/callback",
  "/auth/forget-password",
  "/auth/request-password-reset",
  "/auth/reset-password",
  "/auth/verify-email",
  "/auth/send-verification-email",
  "/auth/email-otp",
  "/auth/magic-link",
  "/auth/error",
] as const;

export function parseSingleUserEmail(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  if (env.KANEO_CLOUD === "true") {
    return null;
  }
  const raw = env.NOOK_SINGLE_USER_EMAIL?.trim().toLowerCase();
  if (!raw || !raw.includes("@")) {
    return null;
  }
  return raw;
}

export function isTrustedPrivateIp(address: string): boolean {
  const trimmed = address.trim();
  if (!trimmed) return false;

  const normalized = trimmed.toLowerCase().startsWith("::ffff:")
    ? trimmed.slice(7)
    : trimmed;

  const family = isIP(normalized);
  if (!family) return false;

  return TRUSTED_PRIVATE_RANGES.check(
    normalized,
    family === 4 ? "ipv4" : "ipv6",
  );
}

export function isSingleUserAuthFallbackPath(pathname: string): boolean {
  const stripped = pathname.replace(/^\/api(?=\/|$)/, "").replace(/\/+$/, "");
  if (!stripped.startsWith("/auth/")) {
    return false;
  }
  for (const prefix of EXCLUDED_AUTH_PATH_PREFIXES) {
    if (stripped === prefix || stripped.startsWith(`${prefix}/`)) {
      return false;
    }
  }
  return true;
}

export function canUseSingleUserSession(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  if (
    headers.get("authorization")?.trim() ||
    headers.get("x-api-key")?.trim()
  ) {
    return null;
  }

  const email = parseSingleUserEmail(env);
  if (!email) {
    return null;
  }

  const clientIp = readClientIp(headers);
  if (clientIp !== null && !isTrustedPrivateIp(clientIp)) {
    return null;
  }

  return email;
}

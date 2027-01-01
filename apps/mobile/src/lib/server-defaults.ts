export const CLOUD_URL = "https://cloud.kaneo.app";

export function normalizeServerUrl(input: string): string {
  let url = input.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url.endsWith("/api")) url = url.slice(0, -4);
  return url.replace(/\/+$/, "");
}

export const DEFAULT_SERVER_URL = normalizeServerUrl(
  process.env.EXPO_PUBLIC_NOOK_SERVER_URL?.trim() || "https://nook.neight.site",
);

export type SignInMode = "cloud" | "self";

export function initialSignInMode(
  lastServerUrl: string | null | undefined,
): SignInMode {
  return lastServerUrl === CLOUD_URL ? "cloud" : "self";
}

export function initialSelfHostedUrl(
  lastServerUrl: string | null | undefined,
  defaultServerUrl = DEFAULT_SERVER_URL,
): string {
  if (lastServerUrl && lastServerUrl !== CLOUD_URL) return lastServerUrl;
  return defaultServerUrl;
}

export function suggestedSelfHostedServers(
  recentServers: readonly string[],
  defaultServerUrl = DEFAULT_SERVER_URL,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of [defaultServerUrl, ...recentServers]) {
    if (!url || url === CLOUD_URL || seen.has(url)) continue;
    seen.add(url);
    result.push(url);
  }
  return result;
}

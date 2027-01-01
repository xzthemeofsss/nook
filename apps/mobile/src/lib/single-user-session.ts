/**
 * Extracts a usable session token from Better Auth's `/api/auth/get-session`
 * payload when Nook's single-user private-network fallback is active.
 */
export function extractSingleUserToken(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as {
    session?: { token?: unknown } | null;
    user?: { id?: unknown } | null;
  };
  const token = record.session?.token;
  const userId = record.user?.id;
  if (typeof token !== "string" || !token.trim()) return null;
  if (typeof userId !== "string" || !userId.trim()) return null;
  return token.trim();
}

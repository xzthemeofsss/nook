import { randomBytes } from "node:crypto";
import { createId } from "@paralleldrive/cuid2";
import { APIError } from "better-auth/api";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import db, { schema } from "../database";
import { getUserSession } from "./get-user-session";
import { canUseSingleUserSession } from "./single-user-session-policy";
import { isBanActive } from "./user-ban";

export {
  canUseSingleUserSession,
  isSingleUserAuthFallbackPath,
  isTrustedPrivateIp,
  parseSingleUserEmail,
} from "./single-user-session-policy";

const SINGLE_USER_SESSION_UA = "nook-single-user";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_REFRESH_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_CACHE_TTL_MS = 60 * 1000;

export type ResolvedUserSession = NonNullable<
  Awaited<ReturnType<typeof getUserSession>>
>;

type CachedToken = {
  email: string;
  token: string;
  expiresAt: number;
};

let cachedToken: CachedToken | null = null;
let inFlightProvision: {
  email: string;
  promise: Promise<string | null>;
} | null = null;

export function invalidateSingleUserSessionCache(): void {
  cachedToken = null;
  inFlightProvision = null;
}

async function findDefaultActiveWorkspaceId(
  userId: string,
): Promise<string | null> {
  const [membership] = await db
    .select({ workspaceId: schema.workspaceUserTable.workspaceId })
    .from(schema.workspaceUserTable)
    .innerJoin(
      schema.workspaceTable,
      eq(schema.workspaceUserTable.workspaceId, schema.workspaceTable.id),
    )
    .where(
      and(
        eq(schema.workspaceUserTable.userId, userId),
        isNull(schema.workspaceTable.archivedAt),
      ),
    )
    .orderBy(schema.workspaceUserTable.joinedAt)
    .limit(1);

  return membership?.workspaceId ?? null;
}

async function provisionSingleUserSessionToken(
  email: string,
): Promise<string | null> {
  const [user] = await db
    .select({
      id: schema.userTable.id,
      banned: schema.userTable.banned,
      banExpires: schema.userTable.banExpires,
    })
    .from(schema.userTable)
    .where(sql`lower(${schema.userTable.email}) = ${email}`)
    .limit(1);

  if (!user || isBanActive(user)) {
    return null;
  }

  const now = new Date();
  const [existing] = await db
    .select({
      id: schema.sessionTable.id,
      token: schema.sessionTable.token,
      expiresAt: schema.sessionTable.expiresAt,
      activeOrganizationId: schema.sessionTable.activeOrganizationId,
    })
    .from(schema.sessionTable)
    .where(
      and(
        eq(schema.sessionTable.userId, user.id),
        eq(schema.sessionTable.userAgent, SINGLE_USER_SESSION_UA),
        gt(schema.sessionTable.expiresAt, now),
      ),
    )
    .orderBy(desc(schema.sessionTable.expiresAt))
    .limit(1);

  if (existing) {
    const needsRefresh =
      existing.expiresAt.getTime() - now.getTime() <
      SESSION_REFRESH_THRESHOLD_MS;
    const activeOrganizationId =
      existing.activeOrganizationId ??
      (await findDefaultActiveWorkspaceId(user.id));
    const needsWorkspaceUpdate =
      existing.activeOrganizationId === null && activeOrganizationId !== null;

    if (needsRefresh || needsWorkspaceUpdate) {
      await db
        .update(schema.sessionTable)
        .set({
          ...(needsRefresh
            ? { expiresAt: new Date(now.getTime() + SESSION_TTL_MS) }
            : {}),
          ...(needsWorkspaceUpdate ? { activeOrganizationId } : {}),
          updatedAt: now,
        })
        .where(eq(schema.sessionTable.id, existing.id));
    }
    return existing.token;
  }

  const activeOrganizationId = await findDefaultActiveWorkspaceId(user.id);
  const token = randomBytes(32).toString("base64url");
  await db.insert(schema.sessionTable).values({
    id: createId(),
    token,
    userId: user.id,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    createdAt: now,
    updatedAt: now,
    userAgent: SINGLE_USER_SESSION_UA,
    activeOrganizationId,
  });

  return token;
}

async function getOrProvisionSingleUserToken(
  email: string,
): Promise<string | null> {
  const now = Date.now();
  if (
    cachedToken &&
    cachedToken.email === email &&
    cachedToken.expiresAt > now
  ) {
    return cachedToken.token;
  }

  if (inFlightProvision && inFlightProvision.email === email) {
    return inFlightProvision.promise;
  }

  const promise = provisionSingleUserSessionToken(email)
    .then((token) => {
      if (token) {
        cachedToken = {
          email,
          token,
          expiresAt: Date.now() + TOKEN_CACHE_TTL_MS,
        };
      }
      return token;
    })
    .finally(() => {
      if (inFlightProvision?.promise === promise) {
        inFlightProvision = null;
      }
    });

  inFlightProvision = { email, promise };
  return promise;
}

function isAuthClientError(error: unknown): boolean {
  if (!(error instanceof APIError)) {
    return false;
  }
  const status = typeof error.statusCode === "number" ? error.statusCode : 0;
  return status >= 400 && status < 500;
}

async function fetchSessionByToken(
  token: string,
): Promise<ResolvedUserSession | null> {
  const headers = new Headers();
  headers.set("authorization", `Bearer ${token}`);
  try {
    const result = await getUserSession(headers);
    if (!result?.user || !result.session) {
      return null;
    }
    return result;
  } catch (error) {
    if (isAuthClientError(error)) {
      return null;
    }
    throw error;
  }
}

export async function resolveSingleUserSession(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ResolvedUserSession | null> {
  const email = canUseSingleUserSession(headers, env);
  if (!email) {
    return null;
  }

  const firstToken = await getOrProvisionSingleUserToken(email);
  if (!firstToken) {
    return null;
  }

  const firstSession = await fetchSessionByToken(firstToken);
  if (firstSession) {
    return firstSession;
  }

  invalidateSingleUserSessionCache();
  const refreshedToken = await getOrProvisionSingleUserToken(email);
  if (!refreshedToken) {
    return null;
  }
  return fetchSessionByToken(refreshedToken);
}

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins";
import { eq, and } from "drizzle-orm";
import { getEnv } from "@education-os/config";
import {
  getDb,
  users,
  authSessions,
  authAccounts,
  authVerifications,
  authTwoFactor,
  type Database,
} from "@education-os/database";

export function getAllowedOrigins(): string[] {
  const env = getEnv();
  const origins = new Set<string>([
    env.APP_URL,
    env.API_URL,
    "http://localhost:3100",
    "http://localhost:4100",
    "http://127.0.0.1:3100",
    "http://127.0.0.1:4100",
  ]);
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return [...origins];
}

export function createAuth(db: Database = getDb()) {
  const env = getEnv();
  const isProd = env.NODE_ENV === "production";
  const resolvedBaseUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : env.APP_URL;

  return betterAuth({
    appName: env.APP_NAME,
    secret: env.AUTH_SECRET,
    baseURL: resolvedBaseUrl,
    basePath: "/api/auth",
    trustedOrigins: getAllowedOrigins(),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
        twoFactor: authTwoFactor,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: false,
      },
    },
    advanced: {
      cookiePrefix: "education_os",
      useSecureCookies: isProd,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        path: "/",
      },
    },
    plugins: [
      twoFactor({
        issuer: env.APP_NAME,
      }),
    ],
  });
}

export type AuthInstance = ReturnType<typeof createAuth>;

let cachedAuth: AuthInstance | null = null;

export function getAuth(): AuthInstance {
  if (!cachedAuth) {
    cachedAuth = createAuth();
  }
  return cachedAuth;
}

export async function listUserSessions(userId: string, db: Database = getDb()) {
  return db
    .select({
      id: authSessions.id,
      ipAddress: authSessions.ipAddress,
      userAgent: authSessions.userAgent,
      createdAt: authSessions.createdAt,
      expiresAt: authSessions.expiresAt,
    })
    .from(authSessions)
    .where(eq(authSessions.userId, userId));
}

export async function revokeUserSession(
  userId: string,
  sessionId: string,
  db: Database = getDb(),
): Promise<boolean> {
  const deleted = await db
    .delete(authSessions)
    .where(and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId)))
    .returning({ id: authSessions.id });
  return deleted.length > 0;
}

export async function revokeAllUserSessions(
  userId: string,
  db: Database = getDb(),
): Promise<number> {
  const deleted = await db
    .delete(authSessions)
    .where(eq(authSessions.userId, userId))
    .returning({ id: authSessions.id });
  return deleted.length;
}

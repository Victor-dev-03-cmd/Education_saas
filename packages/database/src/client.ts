import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import { getEnv } from "@education-os/config";
import { schema } from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

let sqlClient: postgres.Sql | null = null;
let dbInstance: Database | null = null;

/**
 * Safely encodes unencoded special characters (such as `@`, `#`, `?`, `/`, `%`, spaces)
 * in the password segment of a PostgreSQL connection URI without breaking already-encoded URIs.
 */
export function normalizeDatabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/^['"]|['"]$/g, "");
  const protoIdx = trimmed.indexOf("://");
  if (protoIdx === -1) return trimmed;

  const proto = trimmed.slice(0, protoIdx + 3);
  const rest = trimmed.slice(protoIdx + 3);

  // Locate where the authority (user:pass@host:port) ends (first '/' or '?' after '://')
  const queryIdx = rest.indexOf("?");
  const slashIdx = rest.indexOf("/");
  let authorityEnd = rest.length;
  if (slashIdx !== -1 && (queryIdx === -1 || slashIdx < queryIdx)) {
    authorityEnd = slashIdx;
  } else if (queryIdx !== -1) {
    authorityEnd = queryIdx;
  }

  const authority = rest.slice(0, authorityEnd);
  const tail = rest.slice(authorityEnd);

  // Split userinfo from host at the LAST '@' inside authority (handles raw '@' in password)
  const atIdx = authority.lastIndexOf("@");
  if (atIdx === -1) return trimmed;

  const userinfo = authority.slice(0, atIdx);
  const hostPort = authority.slice(atIdx + 1);
  const colonIdx = userinfo.indexOf(":");
  if (colonIdx === -1) return trimmed;

  const user = userinfo.slice(0, colonIdx);
  const rawPassword = userinfo.slice(colonIdx + 1);

  let decodedPassword = rawPassword;
  try {
    decodedPassword = decodeURIComponent(rawPassword);
  } catch {
    // Password contained raw '%' characters — keep literal value before re-encoding
    decodedPassword = rawPassword;
  }

  const encodedUser = encodeURIComponent(decodeURIComponentSafe(user));
  const encodedPassword = encodeURIComponent(decodedPassword);

  return `${proto}${encodedUser}:${encodedPassword}@${hostPort}${tail}`;
}

function decodeURIComponentSafe(input: string): string {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
}

export function classifyDatabaseError(err: unknown): { code: string; message: string } {
  const raw = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("invalid environment configuration") || lower.includes("auth_secret")) {
    return {
      code: "ENV_CONFIG_ERROR",
      message: raw,
    };
  }
  if (lower.includes("127.0.0.1:5439") || lower.includes("econnrefused")) {
    return {
      code: "DB_CONNECTION_REFUSED",
      message:
        "Cannot connect to PostgreSQL. Verify DATABASE_URL is saved in Vercel Environment Variables and redeployed.",
    };
  }
  if (lower.includes("enotfound") || lower.includes("eai_again") || lower.includes("enetunreach")) {
    return {
      code: "DB_HOST_UNREACHABLE",
      message:
        "Cannot reach Supabase database host. On Vercel, use the Supabase Transaction Pooler URI (aws-0-...pooler.supabase.com:6543), not the IPv6 direct db.*.supabase.co:5432 URI.",
    };
  }
  if (
    lower.includes("28p01") ||
    lower.includes("password authentication failed") ||
    lower.includes("sasl") ||
    lower.includes("tenant or user not found")
  ) {
    return {
      code: "DB_AUTH_FAILED",
      message:
        "Supabase database login failed. Verify the exact pooler username (postgres.<project-ref>) and database password in Vercel DATABASE_URL.",
    };
  }
  if (lower.includes("connect_timeout") || lower.includes("etimedout") || lower.includes("timeout")) {
    return {
      code: "DB_TIMEOUT",
      message:
        "Database connection timed out. Ensure Supabase Transaction Pooler (port 6543) is used in Vercel DATABASE_URL.",
    };
  }
  if (lower.includes("42p01") || lower.includes("does not exist")) {
    return {
      code: "DB_SCHEMA_MISSING",
      message: "Database tables are missing on the target database. Run migrations first.",
    };
  }

  return {
    code: "DB_ERROR",
    message: "Database connection error. Check Vercel runtime logs and DATABASE_URL.",
  };
}

function buildPostgresOptions(
  connectionString: string,
  max: number,
): postgres.Options<Record<string, never>> {
  const isLocalHost =
    connectionString.includes("127.0.0.1") ||
    connectionString.includes("localhost") ||
    connectionString.includes("@postgres:");
  const isSupabaseOrPooler =
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("pooler.supabase.com") ||
    connectionString.includes(":6543") ||
    connectionString.includes("sslmode=require");
  const isServerless = Boolean(process.env.VERCEL);
  const useSsl = isSupabaseOrPooler || (!isLocalHost && process.env.NODE_ENV === "production");

  return {
    max: isServerless ? Math.min(max, 5) : max,
    idle_timeout: 20,
    connect_timeout: 10,
    // Required for Supabase PgBouncer transaction pooler (port 6543) and serverless runtimes
    prepare: isSupabaseOrPooler || isServerless ? false : true,
    ssl: useSsl ? "require" : undefined,
  };
}

export function getSqlClient(connectionString?: string): postgres.Sql {
  if (connectionString) {
    const normalized = normalizeDatabaseUrl(connectionString);
    return postgres(normalized, buildPostgresOptions(normalized, 5));
  }
  if (!sqlClient) {
    const env = getEnv();
    const normalized = normalizeDatabaseUrl(env.DATABASE_URL);
    sqlClient = postgres(normalized, buildPostgresOptions(normalized, 10));
  }
  return sqlClient;
}

export function getDb(connectionString?: string): Database {
  if (connectionString) {
    return drizzle(getSqlClient(connectionString), { schema });
  }
  if (!dbInstance) {
    dbInstance = drizzle(getSqlClient(), { schema });
  }
  return dbInstance;
}

export interface TenantDbContext {
  institutionId: string;
  userId: string;
  isPlatformAdmin?: boolean;
}

/**
 * Executes a callback inside a PostgreSQL transaction with session-local RLS
 * variables (`app.current_institution_id`, `app.current_user_id`, `app.is_platform_admin`).
 * Note: `SET LOCAL` guarantees zero context leakage across pooled connections.
 */
export async function withTenantContext<T>(
  ctx: TenantDbContext,
  fn: (tx: Parameters<Parameters<Database["transaction"]>[0]>[0]) => Promise<T>,
  db: Database = getDb(),
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_institution_id', ${ctx.institutionId}, true),
                 set_config('app.current_user_id', ${ctx.userId}, true),
                 set_config('app.is_platform_admin', ${ctx.isPlatformAdmin ? "true" : "false"}, true)`,
    );
    return fn(tx);
  });
}

export async function checkDatabaseReady(db: Database = getDb()): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    await db.execute(sql`SELECT 1 AS ready`);
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Database check failed",
    };
  }
}

export async function closeDb(): Promise<void> {
  if (sqlClient) {
    await sqlClient.end({ timeout: 5 });
    sqlClient = null;
    dbInstance = null;
  }
}

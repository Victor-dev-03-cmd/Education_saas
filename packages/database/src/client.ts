import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import { getEnv } from "@education-os/config";
import { schema } from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

let sqlClient: postgres.Sql | null = null;
let dbInstance: Database | null = null;

function buildPostgresOptions(connectionString: string, max: number): postgres.Options<Record<string, never>> {
  const isSupabaseOrPooler =
    connectionString.includes("supabase.co") ||
    connectionString.includes("pooler.supabase.com") ||
    connectionString.includes(":6543");
  return {
    max,
    idle_timeout: 20,
    connect_timeout: 10,
    // Required for Supabase PgBouncer transaction pooler (port 6543)
    prepare: isSupabaseOrPooler ? false : true,
    ssl: isSupabaseOrPooler ? "require" : undefined,
  };
}

export function getSqlClient(connectionString?: string): postgres.Sql {
  if (connectionString) {
    return postgres(connectionString, buildPostgresOptions(connectionString, 5));
  }
  if (!sqlClient) {
    const env = getEnv();
    sqlClient = postgres(env.DATABASE_URL, buildPostgresOptions(env.DATABASE_URL, 10));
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

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const MIGRATIONS_DIR = join(import.meta.dir, "..", "drizzle");

export async function runMigrations(connectionString?: string): Promise<string[]> {
  const url =
    connectionString ??
    process.env.DATABASE_ADMIN_URL ??
    process.env.DATABASE_URL ??
    "postgresql://education_os_app:education_os_dev_password@127.0.0.1:5439/education_os_dev";

  const sql = postgres(url, { max: 1 });
  const applied: string[] = [];

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS _education_os_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    const existingRows = await sql<{ name: string }[]>`
      SELECT name FROM _education_os_migrations ORDER BY name ASC
    `;
    const existingSet = new Set(existingRows.map((r) => r.name));

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      if (existingSet.has(file)) {
        continue;
      }
      const contents = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(contents);
        await tx.unsafe("INSERT INTO _education_os_migrations (name) VALUES ($1)", [file]);
      });
      applied.push(file);
    }

    await sql.unsafe(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'education_os_app') THEN
          GRANT USAGE ON SCHEMA public TO education_os_app;
          GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO education_os_app;
          GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO education_os_app;
          GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO education_os_app;
        END IF;
      END $$;
    `);

    return applied;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (import.meta.main) {
  runMigrations()
    .then((applied) => {
      console.log(
        applied.length > 0
          ? `Applied migrations: ${applied.join(", ")}`
          : "All migrations are already up to date.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}

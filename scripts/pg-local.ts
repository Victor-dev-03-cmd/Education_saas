import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const PROJECT_ROOT = join(import.meta.dir, "..");
const PG_BIN = "/usr/lib/postgresql/16/bin";
const PG_DATA = join(PROJECT_ROOT, ".cache", "pgdata");
const PG_LOG = join(PROJECT_ROOT, ".cache", "pgdata.log");
const PG_PORT = "5439";

function run(cmd: string[], env?: Record<string, string>) {
  const proc = Bun.spawnSync(cmd, {
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env, ...env },
  });
  if (proc.exitCode !== 0) {
    throw new Error(`Command failed (${proc.exitCode}): ${cmd.join(" ")}`);
  }
}

async function main() {
  const action = process.argv[2] ?? "status";

  if (action === "start") {
    mkdirSync(join(PROJECT_ROOT, ".cache"), { recursive: true });

    if (!existsSync(join(PG_DATA, "PG_VERSION"))) {
      console.log(`Initializing isolated PostgreSQL 16 cluster at ${PG_DATA}...`);
      run([join(PG_BIN, "initdb"), "-D", PG_DATA, "--auth=trust", "--encoding=UTF8", "--locale=C.UTF-8"]);
    }

    const status = Bun.spawnSync([join(PG_BIN, "pg_ctl"), "-D", PG_DATA, "status"], {
      stdout: "pipe",
      stderr: "pipe",
    });

    if (status.exitCode !== 0) {
      console.log(`Starting isolated PostgreSQL 16 on 127.0.0.1:${PG_PORT}...`);
      run([
        join(PG_BIN, "pg_ctl"),
        "-D",
        PG_DATA,
        "-l",
        PG_LOG,
        "-o",
        `-p ${PG_PORT} -h 127.0.0.1 -c unix_socket_directories=''`,
        "start",
      ]);
    } else {
      console.log(`Isolated PostgreSQL 16 is already running on 127.0.0.1:${PG_PORT}.`);
    }

    // Create non-superuser app role (enforces RLS!) & isolated database
    const currentUser = process.env.USER ?? "laxsan_victor";
    const setupSql = `
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'education_os_app') THEN
          CREATE ROLE education_os_app LOGIN PASSWORD 'education_os_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        END IF;
      END $$;
    `;
    run(["psql", "-h", "127.0.0.1", "-p", PG_PORT, "-U", currentUser, "-d", "postgres", "-c", setupSql]);

    const dbCheck = Bun.spawnSync(
      [
        "psql",
        "-h",
        "127.0.0.1",
        "-p",
        PG_PORT,
        "-U",
        currentUser,
        "-d",
        "postgres",
        "-tAc",
        "SELECT 1 FROM pg_database WHERE datname = 'education_os_dev'",
      ],
      { stdout: "pipe", stderr: "pipe" },
    );

    if (dbCheck.stdout.toString().trim() !== "1") {
      run([
        "psql",
        "-h",
        "127.0.0.1",
        "-p",
        PG_PORT,
        "-U",
        currentUser,
        "-d",
        "postgres",
        "-c",
        "CREATE DATABASE education_os_dev;",
      ]);
    }
    console.log("Isolated PostgreSQL ready: education_os_dev on 127.0.0.1:5439");
  } else if (action === "stop") {
    run([join(PG_BIN, "pg_ctl"), "-D", PG_DATA, "stop"]);
  } else {
    const proc = Bun.spawnSync([join(PG_BIN, "pg_ctl"), "-D", PG_DATA, "status"], {
      stdout: "inherit",
      stderr: "inherit",
    });
    process.exit(proc.exitCode);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

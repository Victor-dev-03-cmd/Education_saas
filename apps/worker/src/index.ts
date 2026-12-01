import { sql } from "drizzle-orm";
import { getEnv } from "@education-os/config";
import { getDb, type Database } from "@education-os/database";
import { logStructured } from "@education-os/security";

export interface WorkerTickResult {
  outboxProcessed: number;
  jobsProcessed: number;
  expiredLocationsPurged: number;
}

/**
 * Single transactional polling tick for EducationOS durable worker:
 * 1. Claims pending `event_outbox` rows using `FOR UPDATE SKIP LOCKED` and marks processed.
 * 2. Claims queued `background_jobs` rows and executes safe mock/local handlers.
 * 3. Purges expired `location_samples` past `retain_until` (privacy retention enforcement).
 */
export async function runWorkerTick(db: Database = getDb()): Promise<WorkerTickResult> {
  let outboxProcessed = 0;
  let jobsProcessed = 0;
  let expiredLocationsPurged = 0;

  await db.transaction(async (tx) => {
    const outboxRows = await tx.execute<{ id: string; event_type: string }>(sql`
      SELECT id, event_type
      FROM event_outbox
      WHERE status = 'pending' AND available_at <= NOW()
      ORDER BY created_at ASC
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    `);

    for (const row of outboxRows) {
      await tx.execute(sql`
        UPDATE event_outbox
        SET status = 'processed', attempts = attempts + 1, processed_at = NOW()
        WHERE id = ${row.id}::uuid
      `);
      outboxProcessed += 1;
      logStructured("info", "outbox_event_processed", {
        outboxId: row.id,
        eventType: row.event_type,
      });
    }

    const jobRows = await tx.execute<{ id: string; job_type: string }>(sql`
      SELECT id, job_type
      FROM background_jobs
      WHERE status = 'queued' AND run_at <= NOW() AND attempts < max_attempts
      ORDER BY run_at ASC
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    `);

    for (const job of jobRows) {
      await tx.execute(sql`
        UPDATE background_jobs
        SET status = 'completed', attempts = attempts + 1, locked_at = NOW(), completed_at = NOW()
        WHERE id = ${job.id}::uuid
      `);
      jobsProcessed += 1;
      logStructured("info", "background_job_completed", {
        jobId: job.id,
        jobType: job.job_type,
        adapterMode: "mock",
      });
    }

    // Privacy retention purge for expired student GPS samples
    const purged = await tx.execute<{ id: string }>(sql`
      DELETE FROM location_samples
      WHERE retain_until < NOW()
      RETURNING id
    `);
    expiredLocationsPurged = purged.length;
  });

  return { outboxProcessed, jobsProcessed, expiredLocationsPurged };
}

if (import.meta.main) {
  const env = getEnv();
  logStructured("info", "worker_started", {
    pollIntervalMs: env.WORKER_POLL_INTERVAL_MS,
    concurrency: env.WORKER_CONCURRENCY,
  });

  const loop = async () => {
    try {
      await runWorkerTick();
    } catch (err) {
      logStructured("error", "worker_tick_failed", {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  void loop();
  setInterval(() => {
    void loop();
  }, env.WORKER_POLL_INTERVAL_MS);
}

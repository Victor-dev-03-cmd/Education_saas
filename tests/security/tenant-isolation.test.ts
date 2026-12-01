import { describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../apps/api/src/app";
import { getDb, withTenantContext, branches, students, locationSamples } from "@education-os/database";
import { DEMO_PASSWORD, SEED_IDS } from "../../packages/database/src/seed";

const app = createApp();

async function signInAs(email: string): Promise<string> {
  const res = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3100" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  expect(res.status).toBe(200);
  const rawSetCookie = res.headers.get("set-cookie")!;
  return rawSetCookie
    .split(/,(?=\s*[a-zA-Z0-9_.-]+=)/)
    .map((part) => part.split(";")[0]!.trim())
    .join("; ");
}

describe("Security: Cross-Tenant Isolation, RLS, Safeguarding & Session Revocation", () => {
  test("blocks cross-tenant institution header spoofing (Serendib owner -> Horizon institution)", async () => {
    const cookie = await signInAs("owner@serendib.demo.lk");

    const spoofed = await app.request("/api/v1/branches", {
      headers: {
        Cookie: cookie,
        "x-institution-id": SEED_IDS.horizonInstId,
      },
    });
    expect(spoofed.status).toBe(403);
    const body = (await spoofed.json()) as { error: { code: string } };
    expect(body.error.code).toBe("TENANT_ACCESS_DENIED");
  });

  test("enforces PostgreSQL Row-Level Security at the database kernel level", async () => {
    const db = getDb();

    // Even a broad SELECT * without WHERE returns ONLY Serendib rows under Serendib RLS context
    const serendibBranches = await withTenantContext(
      {
        institutionId: SEED_IDS.serendibInstId,
        userId: "demo-user-serendib-owner",
        isPlatformAdmin: false,
      },
      (tx) => tx.select().from(branches),
      db,
    );
    expect(serendibBranches.length).toBeGreaterThan(0);
    expect(serendibBranches.every((b) => b.institutionId === SEED_IDS.serendibInstId)).toBe(true);

    const horizonStudents = await withTenantContext(
      {
        institutionId: SEED_IDS.horizonInstId,
        userId: "demo-user-horizon-owner",
        isPlatformAdmin: false,
      },
      (tx) => tx.select().from(students),
      db,
    );
    expect(horizonStudents.length).toBeGreaterThan(0);
    expect(horizonStudents.every((s) => s.institutionId === SEED_IDS.horizonInstId)).toBe(true);

    // Even with isPlatformAdmin=true, RLS blocks location_samples reads
    const adminSamples = await withTenantContext(
      {
        institutionId: SEED_IDS.serendibInstId,
        userId: "demo-user-superadmin",
        isPlatformAdmin: true,
      },
      (tx) => tx.select().from(locationSamples),
      db,
    );
    expect(adminSamples).toHaveLength(0);
  });

  test("denies Platform Super Admin automatic access to private student GPS coordinates", async () => {
    const cookie = await signInAs("superadmin@educationos.demo.lk");
    const res = await app.request(`/api/v1/safety/students/${SEED_IDS.studentAaravId}/latest`, {
      headers: { Cookie: cookie },
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("PLATFORM_ADMIN_GPS_FORBIDDEN");
  });

  test("allows verified guardian to check student safety and truthfully reports location_unavailable", async () => {
    const cookie = await signInAs("parent.kavitha@serendib.demo.lk");
    // Refresh reauthentication timestamp
    const reauthRes = await app.request("/api/v1/auth/reauth", {
      method: "POST",
      headers: { Cookie: cookie, Origin: "http://localhost:3100" },
    });
    expect(reauthRes.status).toBe(200);

    const res = await app.request(`/api/v1/safety/students/${SEED_IDS.studentAaravId}/latest`, {
      headers: { Cookie: cookie },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; sample: null };
    expect(body.status).toBe("location_unavailable");
    expect(body.sample).toBeNull();
  });

  test("blocks state-changing API requests from untrusted Origin (CSRF guard)", async () => {
    const cookie = await signInAs("owner@serendib.demo.lk");
    const res = await app.request("/api/v1/branches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: "https://attacker.example",
      },
      body: JSON.stringify({ name: "Evil", code: "EVL", city: "None" }),
    });
    expect(res.status).toBe(403);
  });

  test("enforces immediate session revocation across all sessions", async () => {
    const cookie = await signInAs("teacher.nimal@serendib.demo.lk");

    const before = await app.request("/api/v1/auth/me", { headers: { Cookie: cookie } });
    expect(before.status).toBe(200);

    const revoke = await app.request("/api/v1/auth/sessions/revoke-all", {
      method: "POST",
      headers: { Cookie: cookie, Origin: "http://localhost:3100" },
    });
    expect(revoke.status).toBe(200);

    const after = await app.request("/api/v1/auth/me", { headers: { Cookie: cookie } });
    expect(after.status).toBe(401);
  });

  test("prevents silent deletion of posted accounting journal entries and audit logs", async () => {
    const db = getDb();
    await expect(
      withTenantContext(
        {
          institutionId: SEED_IDS.serendibInstId,
          userId: "demo-user-serendib-owner",
          isPlatformAdmin: false,
        },
        (tx) =>
          tx.execute(sql`DELETE FROM journal_entries WHERE entry_number = 'JE-2026-0001'`),
        db,
      ),
    ).rejects.toThrow(/cannot be deleted/i);

    await expect(
      (async () => {
        await db.execute(
          sql`DELETE FROM audit_logs WHERE id = '11111111-1111-4111-8111-111111111902'::uuid`,
        );
      })(),
    ).rejects.toThrow(/append-only/i);
  });
});

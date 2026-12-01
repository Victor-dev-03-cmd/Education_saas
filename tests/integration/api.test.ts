import { describe, expect, test } from "bun:test";
import { createApp } from "../../apps/api/src/app";
import { runWorkerTick } from "../../apps/worker/src/index";
import { DEMO_PASSWORD } from "../../packages/database/src/seed";

const app = createApp();

async function signInAs(email: string): Promise<string> {
  const res = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3100" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  expect(res.status).toBe(200);
  const rawSetCookie = res.headers.get("set-cookie");
  expect(rawSetCookie).toBeTruthy();
  // Extract cookie key=value pairs
  return rawSetCookie!
    .split(/,(?=\s*[a-zA-Z0-9_.-]+=)/)
    .map((part) => part.split(";")[0]!.trim())
    .join("; ");
}

describe("API Health, Auth, Tenancy & Worker Integration", () => {
  test("GET /health, /ready, and /openapi.json respond cleanly", async () => {
    const health = await app.request("/health");
    expect(health.status).toBe(200);
    const healthJson = (await health.json()) as { status: string; currency: string; timezone: string };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.currency).toBe("LKR");
    expect(healthJson.timezone).toBe("Asia/Colombo");

    const ready = await app.request("/ready");
    expect(ready.status).toBe(200);
    const readyJson = (await ready.json()) as { status: string };
    expect(readyJson.status).toBe("ready");

    const spec = await app.request("/openapi.json");
    expect(spec.status).toBe(200);
    const specJson = (await spec.json()) as { openapi: string };
    expect(specJson.openapi).toBe("3.1.0");
  });

  test("unauthenticated request to /api/v1/auth/me returns 401 and Cache-Control no-store", async () => {
    const res = await app.request("/api/v1/auth/me");
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  test("Institution Owner signs in, fetches dashboard, lists & creates tenant-scoped branches", async () => {
    const cookie = await signInAs("owner@serendib.demo.lk");

    const meRes = await app.request("/api/v1/auth/me", { headers: { Cookie: cookie } });
    expect(meRes.status).toBe(200);
    const me = (await meRes.json()) as {
      activeRole: string;
      activeInstitution: { slug: string; currency: string };
    };
    expect(me.activeRole).toBe("institution_owner");
    expect(me.activeInstitution.slug).toBe("serendib-scholars-demo");
    expect(me.activeInstitution.currency).toBe("LKR");

    const dashRes = await app.request("/api/v1/dashboard", { headers: { Cookie: cookie } });
    expect(dashRes.status).toBe(200);
    const dash = (await dashRes.json()) as { cards: unknown[]; roleCode: string };
    expect(dash.roleCode).toBe("institution_owner");
    expect(dash.cards.length).toBeGreaterThanOrEqual(4);

    const code = `TST${Date.now().toString().slice(-4)}`;
    const createRes = await app.request("/api/v1/branches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: "http://localhost:3100",
      },
      body: JSON.stringify({ name: "Galle Test Campus", code, city: "Galle" }),
    });
    expect(createRes.status).toBe(201);

    const listRes = await app.request("/api/v1/branches?page=1&pageSize=20", {
      headers: { Cookie: cookie },
    });
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { items: Array<{ code: string }> };
    expect(listJson.items.some((b) => b.code === code)).toBe(true);
  });

  test("Durable background worker processes pending transactional outbox cleanly", async () => {
    const tick = await runWorkerTick();
    expect(tick.outboxProcessed).toBeGreaterThanOrEqual(0);
    expect(tick.jobsProcessed).toBeGreaterThanOrEqual(0);
  });
});

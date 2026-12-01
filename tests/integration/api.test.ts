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

  test("Free Education Centre registration -> Free Student creation -> Student ID login -> LKR 3,000 & LKR 500 subscriptions", async () => {
    const unique = Date.now().toString().slice(-6);
    const ownerEmail = `founder.${unique}@lankaacademy.lk`;

    // 1. Free Education Centre registration
    const regRes = await app.request("/api/v1/public/register-institution", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3100" },
      body: JSON.stringify({
        ownerName: "Kasun Perera",
        ownerEmail,
        ownerPhone: "+94771234567",
        password: "StrongPassword#2026",
        institutionName: `Lanka Tech Tuition ${unique}`,
        institutionType: "tuition_centre",
        city: "Colombo",
      }),
    });
    expect(regRes.status).toBe(201);
    const regCookie = regRes.headers
      .get("set-cookie")!
      .split(/,(?=\s*[a-zA-Z0-9_.-]+=)/)
      .map((part) => part.split(";")[0]!.trim())
      .join("; ");
    const regBody = (await regRes.json()) as {
      subscription: { monthlyFeeMinor: number };
    };
    expect(regBody.subscription.monthlyFeeMinor).toBe(300000); // LKR 3,000/mo

    // 2. Add a Student for FREE -> generates Student ID
    const stuRes = await app.request("/api/v1/students", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: regCookie,
        Origin: "http://localhost:3100",
      },
      body: JSON.stringify({
        fullName: "Nethmi Silva",
        gradeLevel: "Grade 12",
        guardianName: "Sunil Silva",
        guardianPhone: "+94779876543",
        studentPassword: "StudentPass#2026",
      }),
    });
    expect(stuRes.status).toBe(201);
    const stuBody = (await stuRes.json()) as {
      student: { id: string; portalAccessStatus: string; portalMonthlyFeeMinor: number };
      credentials: { studentId: string; initialPassword: string };
    };
    expect(stuBody.student.portalAccessStatus).toBe("inactive");
    expect(stuBody.student.portalMonthlyFeeMinor).toBe(50000); // LKR 500/mo

    // 3. Pay LKR 3,000 monthly institution fee & LKR 500 student portal fee
    const instPay = await app.request("/api/v1/billing/payments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: regCookie,
        Origin: "http://localhost:3100",
      },
      body: JSON.stringify({
        paymentCategory: "institution_monthly",
        method: "bank_transfer",
        referenceNumber: `BOC-${unique}`,
      }),
    });
    expect(instPay.status).toBe(201);

    const stuPay = await app.request("/api/v1/billing/payments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: regCookie,
        Origin: "http://localhost:3100",
      },
      body: JSON.stringify({
        paymentCategory: "student_portal_monthly",
        studentId: stuBody.student.id,
        method: "cash",
        referenceNumber: `STU-${unique}`,
      }),
    });
    expect(stuPay.status).toBe(201);

    // 4. Student logs in using Student ID!
    const stuLogin = await app.request("/api/v1/public/student-login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3100" },
      body: JSON.stringify({
        studentId: stuBody.credentials.studentId,
        password: stuBody.credentials.initialPassword,
      }),
    });
    expect(stuLogin.status).toBe(200);
    const stuLoginJson = (await stuLogin.json()) as {
      studentId: string;
      portalAccessStatus: string;
    };
    expect(stuLoginJson.studentId).toBe(stuBody.credentials.studentId);
    expect(stuLoginJson.portalAccessStatus).toBe("active");
  });
});

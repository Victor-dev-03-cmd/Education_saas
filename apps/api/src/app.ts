import { Hono, type Context } from "hono";
import { eq } from "drizzle-orm";
import { getEnv } from "@education-os/config";
import {
  createBranchSchema,
  createInstitutionSchema,
  createMembershipSchema,
  paginationQuerySchema,
  ROLE_CODES,
  switchInstitutionSchema,
  updateInstitutionSchema,
  type PermissionCode,
} from "@education-os/contracts";
import {
  checkDatabaseReady,
  getDb,
  roles,
  users,
  type Database,
} from "@education-os/database";
import {
  createAuth,
  listUserSessions,
  revokeAllUserSessions,
  revokeUserSession,
  type AuthInstance,
} from "@education-os/auth";
import {
  assignInstitutionMembership,
  createBranch,
  DomainError,
  getCurrentInstitution,
  getGuardedStudentLocation,
  getRoleDashboard,
  listBranches,
  listInstitutionMemberships,
  registerInstitution,
  resolveAuthMe,
  switchActiveInstitution,
  updateCurrentInstitution,
  verifyTenantAccess,
  type ResolvedTenantAccess,
} from "@education-os/domain";
import {
  getPermissionsForRole,
  hasPermission,
  logStructured,
  SlidingWindowRateLimiter,
  validateOriginHeader,
} from "@education-os/security";
import { buildOpenApiSpec } from "./openapi";

type AppVariables = {
  userId: string;
  sessionId: string;
  tenantAccess?: ResolvedTenantAccess;
};

const STARTED_AT = Date.now();

export function createApp(deps?: { db?: Database; auth?: AuthInstance }) {
  const env = getEnv();
  const db = deps?.db ?? getDb();
  const auth = deps?.auth ?? createAuth(db);

  const authRateLimiter = new SlidingWindowRateLimiter(30, 60_000);
  const apiRateLimiter = new SlidingWindowRateLimiter(180, 60_000);

  const allowedOrigins = [
    env.APP_URL,
    env.API_URL,
    "http://localhost:3100",
    "http://localhost:4100",
    "http://127.0.0.1:3100",
    "http://127.0.0.1:4100",
  ];

  const app = new Hono<{ Variables: AppVariables }>();

  // 1. Security Headers, No-Store Private Caching, Origin CSRF Check & Structured Logging
  app.use("*", async (c, next) => {
    const start = Date.now();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");

    if (c.req.path.startsWith("/api/")) {
      c.header("Cache-Control", "no-store, private");
      const origin = c.req.header("origin");
      if (!validateOriginHeader(c.req.method, origin, allowedOrigins)) {
        return c.json(
          { error: { code: "INVALID_ORIGIN", message: "Origin header is not allowed" } },
          403,
        );
      }
    }

    await next();

    logStructured("info", "http_request", {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Date.now() - start,
    });
  });

  // 2. Global error handler
  app.onError((err, c) => {
    if (err instanceof DomainError) {
      return c.json(
        { error: { code: err.code, message: err.message } },
        err.statusCode as 400 | 401 | 403 | 404 | 409 | 500,
      );
    }
    logStructured("error", "unhandled_api_error", {
      path: c.req.path,
      message: err instanceof Error ? err.message : String(err),
    });
    return c.json(
      { error: { code: "INTERNAL_ERROR", message: "An unexpected internal error occurred" } },
      500,
    );
  });

  // 3. Health, Readiness & OpenAPI Docs
  app.get("/health", (c) => {
    return c.json({
      status: "ok",
      service: "education-os-api",
      version: "0.1.0",
      timezone: env.DEFAULT_TIMEZONE,
      currency: env.DEFAULT_CURRENCY,
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/ready", async (c) => {
    const dbCheck = await checkDatabaseReady(db);
    if (!dbCheck.ok) {
      return c.json(
        {
          status: "degraded",
          checks: { database: dbCheck },
        },
        503,
      );
    }
    return c.json({
      status: "ready",
      checks: { database: dbCheck },
    });
  });

  app.get("/openapi.json", (c) => c.json(buildOpenApiSpec(env.API_URL)));

  app.get("/docs", (c) => {
    const spec = buildOpenApiSpec(env.API_URL);
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>EducationOS API Reference</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 24px auto; max-width: 880px; padding: 0 16px; color: #0f172a; background: #f8fafc; }
    code, pre { background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-size: 13px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
    .method { display: inline-block; font-weight: 700; font-size: 12px; padding: 2px 8px; border-radius: 999px; background: #0f766e; color: #fff; margin-right: 8px; }
  </style>
</head>
<body>
  <h1>${spec.info.title} <small>v${spec.info.version}</small></h1>
  <p>${spec.info.description}</p>
  <p>Machine-readable schema: <a href="/openapi.json">/openapi.json</a></p>
  ${Object.entries(spec.paths)
    .map(([path, methods]) =>
      Object.entries(methods)
        .map(
          ([method, meta]) =>
            `<div class="card"><span class="method">${method.toUpperCase()}</span><code>${path}</code><p style="margin:6px 0 0;color:#475569">${(meta as { summary?: string }).summary ?? ""}</p></div>`,
        )
        .join(""),
    )
    .join("")}
</body>
</html>`;
    return c.html(html);
  });

  // 4. Better Auth Handler (with rate limiting on POST)
  app.on(["POST", "GET"], "/api/auth/*", async (c) => {
    if (c.req.method === "POST") {
      const ip = c.req.header("x-forwarded-for") ?? "local";
      const rl = authRateLimiter.check(`auth:${ip}`);
      if (!rl.allowed) {
        c.header("Retry-After", String(rl.retryAfterSeconds));
        return c.json(
          { error: { code: "RATE_LIMITED", message: "Too many authentication requests" } },
          429,
        );
      }
    }
    const response = await auth.handler(c.req.raw);
    return response;
  });

  // Helper: Require authenticated Better Auth session
  async function requireSession(c: Context<{ Variables: AppVariables }>, next: () => Promise<void>) {
    const ip = c.req.header("x-forwarded-for") ?? "local";
    const rl = apiRateLimiter.check(`api:${ip}`);
    if (!rl.allowed) {
      c.header("Retry-After", String(rl.retryAfterSeconds));
      return c.json({ error: { code: "RATE_LIMITED", message: "Rate limit exceeded" } }, 429);
    }

    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session?.user?.id || !session?.session?.id) {
      return c.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        401,
      );
    }
    c.set("userId", session.user.id);
    c.set("sessionId", session.session.id);
    await next();
  }

  // Helper: Resolve & verify server-side tenant membership
  async function requireTenant(
    c: Context<{ Variables: AppVariables }>,
    requiredPermission?: PermissionCode,
  ): Promise<ResolvedTenantAccess> {
    const userId = c.get("userId");
    // Optional requested institution selector — NEVER trusted without membership check
    const requestedInstitutionId = c.req.header("x-institution-id") ?? null;
    const access = await verifyTenantAccess(db, userId, requestedInstitutionId);
    if (requiredPermission && !hasPermission(access.roleCode, requiredPermission)) {
      throw new DomainError(
        "FORBIDDEN",
        `Role '${access.roleCode}' lacks required permission '${requiredPermission}'`,
        403,
      );
    }
    c.set("tenantAccess", access);
    return access;
  }

  // 5. Authenticated v1 Routes
  const v1 = new Hono<{ Variables: AppVariables }>();
  v1.use("*", requireSession);

  v1.get("/auth/me", async (c) => {
    const me = await resolveAuthMe(db, c.get("userId"));
    return c.json(me);
  });

  v1.post("/auth/switch-institution", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = switchInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid institutionId", details: parsed.error.flatten() } },
        400,
      );
    }
    const me = await switchActiveInstitution(db, c.get("userId"), parsed.data.institutionId);
    return c.json(me);
  });

  v1.get("/auth/sessions", async (c) => {
    const sessions = await listUserSessions(c.get("userId"), db);
    return c.json({
      currentSessionId: c.get("sessionId"),
      sessions,
    });
  });

  v1.post("/auth/sessions/:sessionId/revoke", async (c) => {
    const ok = await revokeUserSession(c.get("userId"), c.req.param("sessionId"), db);
    if (!ok) {
      return c.json({ error: { code: "NOT_FOUND", message: "Session not found" } }, 404);
    }
    return c.json({ revoked: true });
  });

  v1.post("/auth/sessions/revoke-all", async (c) => {
    const count = await revokeAllUserSessions(c.get("userId"), db);
    return c.json({ revokedCount: count });
  });

  v1.post("/auth/reauth", async (c) => {
    const userId = c.get("userId");
    const now = new Date();
    await db.update(users).set({ lastReauthAt: now, updatedAt: now }).where(eq(users.id, userId));
    return c.json({ reauthenticatedAt: now.toISOString() });
  });

  // Institutions
  v1.post("/institutions", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = createInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid institution payload", details: parsed.error.flatten() } },
        400,
      );
    }
    const created = await registerInstitution(
      db,
      c.get("userId"),
      parsed.data,
      c.req.header("x-forwarded-for") ?? null,
    );
    return c.json(created, 201);
  });

  v1.get("/institutions/current", async (c) => {
    const access = await requireTenant(c, "institution:read");
    const data = await getCurrentInstitution(db, access);
    return c.json(data);
  });

  v1.patch("/institutions/current", async (c) => {
    const access = await requireTenant(c, "institution:manage");
    const body = await c.req.json().catch(() => null);
    const parsed = updateInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid institution update", details: parsed.error.flatten() } },
        400,
      );
    }
    const updated = await updateCurrentInstitution(
      db,
      access,
      parsed.data,
      c.req.header("x-forwarded-for") ?? null,
    );
    return c.json({ institution: updated });
  });

  // Branches
  v1.get("/branches", async (c) => {
    const access = await requireTenant(c, "branch:read");
    const parsed = paginationQuerySchema.safeParse({
      page: c.req.query("page"),
      pageSize: c.req.query("pageSize"),
    });
    const { page, pageSize } = parsed.success ? parsed.data : { page: 1, pageSize: 20 };
    const result = await listBranches(db, access, page, pageSize);
    return c.json(result);
  });

  v1.post("/branches", async (c) => {
    const access = await requireTenant(c, "branch:manage");
    const body = await c.req.json().catch(() => null);
    const parsed = createBranchSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid branch payload", details: parsed.error.flatten() } },
        400,
      );
    }
    const created = await createBranch(
      db,
      access,
      parsed.data,
      c.req.header("x-forwarded-for") ?? null,
    );
    return c.json({ branch: created }, 201);
  });

  // Memberships & Roles
  v1.get("/memberships", async (c) => {
    const access = await requireTenant(c, "membership:read");
    const items = await listInstitutionMemberships(db, access);
    return c.json({ items });
  });

  v1.post("/memberships", async (c) => {
    const access = await requireTenant(c, "membership:manage");
    const body = await c.req.json().catch(() => null);
    const parsed = createMembershipSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid membership payload", details: parsed.error.flatten() } },
        400,
      );
    }
    const created = await assignInstitutionMembership(
      db,
      access,
      parsed.data,
      c.req.header("x-forwarded-for") ?? null,
    );
    return c.json({ membership: created }, 201);
  });

  v1.get("/roles", async (c) => {
    await requireTenant(c, "institution:read");
    const rows = await db.select().from(roles);
    return c.json({
      items: ROLE_CODES.map((code) => ({
        code,
        name: rows.find((r) => r.code === code)?.name ?? code,
        permissions: getPermissionsForRole(code),
      })),
    });
  });

  // Role-Specific Dashboard (EDU-02)
  v1.get("/dashboard", async (c) => {
    const access = await requireTenant(c, "institution:read");
    const payload = await getRoleDashboard(db, access);
    return c.json(payload);
  });

  // Child-Safeguarded Student Location Endpoint (EDU-01/02 boundary)
  v1.get("/safety/students/:studentId/latest", async (c) => {
    const access = await requireTenant(c, "institution:read");
    const studentId = c.req.param("studentId");
    const result = await getGuardedStudentLocation(
      db,
      access,
      studentId,
      c.req.header("x-forwarded-for") ?? null,
    );
    return c.json(result);
  });

  app.route("/api/v1", v1);

  return app;
}

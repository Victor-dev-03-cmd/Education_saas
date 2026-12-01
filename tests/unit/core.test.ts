import { describe, expect, test } from "bun:test";
import { getEnv } from "@education-os/config";
import { classifyDatabaseError, normalizeDatabaseUrl } from "@education-os/database";
import {
  createBranchSchema,
  createInstitutionSchema,
  locationSampleContractSchema,
  ROLE_CODES,
} from "@education-os/contracts";
import { formatLkr, JOURNEY_STATE_LABELS, ROLE_LABELS, t } from "@education-os/i18n";
import {
  evaluateStudentLocationAccess,
  hasPermission,
  redactSensitiveData,
  SlidingWindowRateLimiter,
  validateOriginHeader,
} from "@education-os/security";

describe("Config & Contracts", () => {
  test("rejects default dev AUTH_SECRET in production mode", () => {
    expect(() =>
      getEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/db",
        AUTH_SECRET: "dev-only-change-me-education-os-auth-secret-minimum-32-chars",
        INTERNAL_API_SECRET: "prod-secret-internal-api-key-minimum-32-chars",
      }),
    ).toThrow(/default development value/);
  });

  test("normalizes Vercel env vars, blank strings, and Supabase DATABASE_URL passwords with @ and _", () => {
    const env = getEnv({
      NODE_ENV: "production",
      DATABASE_URL: '"postgresql://postgres.ref:MyPass@123_!@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres"',
      AUTH_SECRET: "a-very-secure-production-secret-minimum-32-chars",
      INTERNAL_API_SECRET: "",
      APP_URL: "",
      VERCEL_PROJECT_PRODUCTION_URL: "education-saas.vercel.app",
    });
    expect(env.APP_URL).toBe("https://education-saas.vercel.app");
    expect(env.API_URL).toBe("https://education-saas.vercel.app");
    expect(env.INTERNAL_API_SECRET).toBe("a-very-secure-production-secret-minimum-32-chars");

    const normalized = normalizeDatabaseUrl(env.DATABASE_URL);
    expect(normalized).toBe(
      "postgresql://postgres.ref:MyPass%40123_!@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres",
    );
    expect(new URL(normalized).hostname).toBe("aws-0-ap-northeast-1.pooler.supabase.com");

    // Idempotent when already percent-encoded
    expect(normalizeDatabaseUrl(normalized)).toBe(normalized);

    expect(classifyDatabaseError(new Error("getaddrinfo ENOTFOUND db.xyz.supabase.co")).code).toBe(
      "DB_HOST_UNREACHABLE",
    );
    expect(classifyDatabaseError(new Error("password authentication failed for user postgres")).code).toBe(
      "DB_AUTH_FAILED",
    );
  });

  test("validates institution and branch schemas strictly", () => {
    expect(
      createInstitutionSchema.safeParse({
        name: "Colombo Science Academy",
        slug: "colombo-science",
        primaryColor: "#0F766E",
      }).success,
    ).toBe(true);

    expect(
      createInstitutionSchema.safeParse({
        name: "Bad Slug",
        slug: "UPPER CASE!",
      }).success,
    ).toBe(false);

    expect(
      createBranchSchema.safeParse({
        name: "Nugegoda",
        code: "NUG01",
        city: "Colombo",
      }).success,
    ).toBe(true);
  });

  test("location sample contract separates foreground GPS from confirmed arrival", () => {
    const valid = locationSampleContractSchema.safeParse({
      studentId: "11111111-1111-4111-8111-111111111501",
      journeySessionId: null,
      source: "web_foreground_gps",
      latitude: 6.9271,
      longitude: 79.8612,
      accuracyMeters: 25,
      observedAt: new Date().toISOString(),
      isConfirmedArrival: false,
    });
    expect(valid.success).toBe(true);
  });
});

describe("Localization (EN / TA / SI) & LKR formatting", () => {
  test("formats integer minor units (cents) accurately into LKR", () => {
    const formatted = formatLkr(850000, "en");
    expect(formatted).toContain("8,500.00");
    expect(formatted).toMatch(/LKR|Rs/);
  });

  test("provides Tamil, Sinhala, and English translations for roles and journey states", () => {
    expect(t("ta", "nav.home")).toBe("முகப்பு");
    expect(t("si", "nav.home")).toBe("මුල් පිටුව");
    expect(ROLE_LABELS.parent_guardian.ta.length).toBeGreaterThan(2);
    expect(JOURNEY_STATE_LABELS.arrival_confirmed.si.length).toBeGreaterThan(2);
    expect(ROLE_CODES).toHaveLength(10);
  });
});

describe("RBAC & Child-Safeguarding Security Policies", () => {
  test("platform_super_admin never has guardian location permission", () => {
    expect(hasPermission("platform_super_admin", "platform:manage")).toBe(true);
    expect(hasPermission("platform_super_admin", "location:request_guardian")).toBe(false);
    expect(hasPermission("parent_guardian", "location:request_guardian")).toBe(true);
  });

  test("evaluateStudentLocationAccess enforces strict child safeguarding", () => {
    const now = new Date();
    const recent = new Date(now.getTime() - 2 * 60_000);
    const stale = new Date(now.getTime() - 60 * 60_000);

    expect(
      evaluateStudentLocationAccess({
        actorRoleCode: "platform_super_admin",
        isVerifiedGuardian: true,
        custodyRestrictionFlag: false,
        locationAccessRevokedAt: null,
        lastReauthAt: recent,
        now,
      }),
    ).toEqual({ allowed: false, reason: "PLATFORM_ADMIN_GPS_FORBIDDEN" });

    expect(
      evaluateStudentLocationAccess({
        actorRoleCode: "teacher",
        isVerifiedGuardian: false,
        custodyRestrictionFlag: false,
        locationAccessRevokedAt: null,
        lastReauthAt: recent,
        now,
      }),
    ).toEqual({ allowed: false, reason: "ROLE_NOT_AUTHORIZED_FOR_GPS" });

    expect(
      evaluateStudentLocationAccess({
        actorRoleCode: "parent_guardian",
        isVerifiedGuardian: true,
        custodyRestrictionFlag: true,
        locationAccessRevokedAt: null,
        lastReauthAt: recent,
        now,
      }),
    ).toEqual({ allowed: false, reason: "CUSTODY_SAFEGUARDING_RESTRICTION" });

    expect(
      evaluateStudentLocationAccess({
        actorRoleCode: "parent_guardian",
        isVerifiedGuardian: true,
        custodyRestrictionFlag: false,
        locationAccessRevokedAt: null,
        lastReauthAt: stale,
        now,
      }),
    ).toEqual({ allowed: false, reason: "REAUTHENTICATION_REQUIRED" });

    expect(
      evaluateStudentLocationAccess({
        actorRoleCode: "parent_guardian",
        isVerifiedGuardian: true,
        custodyRestrictionFlag: false,
        locationAccessRevokedAt: null,
        lastReauthAt: recent,
        now,
      }),
    ).toEqual({ allowed: true, reason: "AUTHORIZED" });
  });

  test("redacts secrets & coordinates from logs and enforces CSRF Origin + rate limit", () => {
    const redacted = redactSensitiveData({
      password: "secret",
      latitude: 6.9,
      nested: { token: "abc", ok: true },
    }) as Record<string, unknown>;
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.latitude).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).token).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).ok).toBe(true);

    expect(validateOriginHeader("POST", "http://localhost:3100", ["http://localhost:3100"])).toBe(true);
    expect(validateOriginHeader("POST", "https://evil.example", ["http://localhost:3100"])).toBe(false);

    const limiter = new SlidingWindowRateLimiter(2, 1000);
    expect(limiter.check("k", 100).allowed).toBe(true);
    expect(limiter.check("k", 200).allowed).toBe(true);
    expect(limiter.check("k", 300).allowed).toBe(false);
    expect(limiter.check("k", 1200).allowed).toBe(true);
  });
});

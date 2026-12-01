# Security & Child-Safeguarding Model — EducationOS

## 1. Threat Model & Core Invariants
Student records, guardian contact information, financial ledgers, and student location samples are **high-sensitivity data** subject to strict multi-tenant and child-safeguarding boundaries.

### Non-Negotiable Invariants
1. **No Client-Trusted Tenancy:** The server never trusts `x-institution-id` or request body `institutionId` without verifying an active `memberships` row for the authenticated `userId`.
2. **PostgreSQL Row-Level Security (RLS):** Tenant tables carry RLS policies bound to `current_setting('app.current_institution_id', true)`.
3. **Zero Automatic GPS Access for Platform Admins:** `platform_super_admin` is explicitly blocked from reading `location_samples` and `location_requests`. Only verified, non-revoked, non-custody-restricted guardians (and the student themselves) may view location data.
4. **Honest Safety Semantics:** Browser foreground GPS is always labeled as an estimate with accuracy (`accuracyMeters`) and timestamp (`observedAt`). It is never presented as continuous background tracking or proof of physical safety.
5. **No Covert Tracking & No Public Links:** Location endpoints require authenticated sessions + recent reauthentication (`reauth_at` freshness window) and log every read in `location_access_logs`. No shareable public location URLs exist.
6. **Immutable Financial & Audit Records:** `audit_logs`, `location_access_logs`, and posted `journal_entries` cannot be silently mutated or deleted.

## 2. Authentication & Session Security
- **Library:** Better Auth with Drizzle PostgreSQL adapter (`scrypt` password hashing).
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when served over HTTPS (`NODE_ENV=production`).
- **Session Revocation:** Single-session sign-out and `POST /api/v1/auth/sessions/revoke-all` invalidate database session rows immediately.
- **MFA:** Optional TOTP two-factor authentication supported via Better Auth `twoFactor` schema & endpoints.
- **CSRF & Origin Protection:** State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) verify `Origin` / `Referer` against `APP_URL` / `API_URL` allowlists.
- **Rate Limiting:** In-memory sliding-window rate limiter on auth and sensitive endpoints (upgradeable to PostgreSQL/edge limiter in multi-instance production).

## 3. OWASP Controls Checklist
- **SQL Injection:** Parameterized Drizzle ORM queries only.
- **XSS:** React auto-escaping, strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Caching:** Private `/api/*` responses always set `Cache-Control: no-store, private`.
- **PII in Logs:** Structured logger redacts `password`, `token`, `cookie`, `authorization`, `latitude`, `longitude`, and `phone`.
- **Compliance Note:** Prior to production pilot in Sri Lanka, review against the Sri Lanka Personal Data Protection Act (PDPA No. 9 of 2022) and applicable child-safeguarding institutional policies.

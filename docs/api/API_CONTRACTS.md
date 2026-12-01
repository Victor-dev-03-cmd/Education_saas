# API Contracts — EducationOS

Base URL (via Next.js same-origin proxy): `/api` -> `apps/api` (`http://localhost:4100`).
OpenAPI 3.1 Specification: `GET /openapi.json` | Interactive Docs: `GET /docs`.

## 1. Health & Readiness
- `GET /health` — Process liveness check (no DB dependency, returns version, uptime, timestamp in `Asia/Colombo` & UTC).
- `GET /ready` — Readiness probe verifying PostgreSQL connectivity and schema presence (`200` ready / `503` degraded).

## 2. Authentication (`Better Auth` + Session Controls)
- `POST /api/auth/sign-in/email` — Email + password login (sets HTTP-only session cookie).
- `POST /api/auth/sign-up/email` — Account registration (when enabled).
- `POST /api/auth/sign-out` — Revokes current session and clears cookie.
- `GET /api/v1/auth/me` — Returns current authenticated user, active institution context, all verified memberships, effective permissions, and MFA status.
- `POST /api/v1/auth/switch-institution` — Switches active institution context after verifying active membership on the server.
- `GET /api/v1/auth/sessions` — Lists active sessions for the current user.
- `POST /api/v1/auth/sessions/:sessionId/revoke` — Revokes a specific session belonging to the current user.
- `POST /api/v1/auth/sessions/revoke-all` — Revokes all sessions for the current user.

## 3. Multi-Tenant Institutions, Branches & Memberships (EDU-01)
- `GET /api/v1/institutions/current` — Active institution profile, branding (`primaryColor`), localization (`LKR`, `Asia/Colombo`, `defaultLocale`), subscription summary.
- `PATCH /api/v1/institutions/current` — Update institution profile & branding (requires `institution:manage`).
- `POST /api/v1/institutions` — Register a new institution (creates institution + default branch + owner membership + initial chart of accounts seed).
- `GET /api/v1/branches` — List branches for active institution (paginated, tenant-scoped).
- `POST /api/v1/branches` — Create a branch in active institution (requires `branch:manage`).
- `GET /api/v1/memberships` — List members and roles in active institution (requires `membership:read`).
- `POST /api/v1/memberships` — Assign/invite a role membership in active institution (requires `membership:manage`).
- `GET /api/v1/roles` — List system roles and permission matrix.

## 4. Role-Specific Mobile Dashboard & Safety Boundary (EDU-02)
- `GET /api/v1/dashboard` — Returns role-specific mobile summary cards, navigation badges, recent activity, and active academic year scoped to the caller's verified membership and role.
- `GET /api/v1/safety/students/:studentId/latest` — Guarded endpoint demonstrating child-safeguarding boundary: explicitly denies `platform_super_admin` and non-verified guardians (`403`), logs access attempts, and returns truthful status (`location_unavailable` vs verified arrival/foreground estimate).

## 5. Future Native Companion Contract (EDU-12 Readiness)
- Reserved namespace: `/api/v1/companion/*` (device registration, Expo push tokens, journey-scoped foreground/background telemetry, geofence triggers).
- All DTOs live in `packages/contracts` using Zod so web, API, worker, and future React Native Expo client share identical runtime validation and TypeScript types.

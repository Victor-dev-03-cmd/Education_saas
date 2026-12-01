# EducationOS

**Mobile-first Multi-Tenant Education ERP & Student Safety SaaS Platform** (Temporary development name: *EducationOS*).

Built independently for Sri Lankan tuition centres, private education centres, schools, colleges, Montessori institutions, vocational institutes, and multi-branch academies (`LKR`, `Asia/Colombo`, Tamil / Sinhala / English).

## Key Architectural Highlights

- **Mobile-first PWA (`apps/web`)**: Next.js App Router, React 19, TypeScript strict mode, Tailwind CSS v4, Iconsax-compatible iconography, TanStack Query, React Hook Form + Zod, Web App Manifest, Service Worker offline app shell, IndexedDB helper, role-specific bottom navigation & adaptive desktop sidebar.
- **Modular Monolith API (`apps/api`)**: Bun + Hono.js REST API, OpenAPI 3.1 (`/openapi.json` & `/docs`), Better Auth HTTP-only session cookies + optional MFA + session revocation, server-enforced multi-tenant RBAC, rate limiting, structured JSON logging, `/health` & `/ready`.
- **Durable Background Worker (`apps/worker`)**: PostgreSQL-backed transactional outbox + `background_jobs` processor (no mandatory Redis/Kafka/Docker).
- **Database (`packages/database`)**: PostgreSQL + Drizzle ORM, SQL migrations, tenant-aware foreign keys, PostgreSQL Row-Level Security (RLS) policies, and safe fictional Sri Lankan seed data.
- **Future Companion Boundary**: REST contracts explicitly designed for a future React Native + Expo Student Safety Companion APK without overclaiming continuous background browser GPS.

## Repository Structure

```text
education-saas/
  apps/
    web/          # Next.js mobile-first PWA + same-origin /api/* proxy
    api/          # Bun + Hono.js API + Better Auth + OpenAPI
    worker/       # Durable outbox & background job worker
  packages/
    config/       # Zod-validated environment configuration
    contracts/    # Shared Zod DTOs, enums, roles, permissions, OpenAPI schemas
    database/     # Drizzle schema (39 entities), SQL migrations, RLS, seed
    security/     # Tenant context, RBAC/ABAC guard, rate limiter, audit logging
    auth/         # Better Auth + Drizzle adapter + MFA + session revocation
    domain/       # Domain services & repositories (institutions, branches, users, dashboards)
    i18n/         # English (en), Tamil (ta), Sinhala (si) dictionaries + LKR/Colombo formatters
    ui/           # Mobile-first UI tokens & Iconsax-compatible icon set
  tests/
    unit/         # Pure domain, security, contract, i18n unit tests
    integration/  # API + PostgreSQL integration tests
    security/     # Cross-tenant isolation, RBAC, session revocation & GPS safety tests
    e2e/          # Playwright mobile (390x844) & desktop (1280x800) acceptance tests
  docs/
    architecture/ # System architecture & ER diagram (DATABASE_SCHEMA.md)
    product/      # PRD & phased roadmap (EDU-00 .. EDU-14)
    security/     # Threat model, tenant isolation & child-safeguarding controls
    api/          # API contracts & companion boundaries
    adr/          # Architecture Decision Records
    HANDOFF_LATEST.md
```

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` (or use `bun run scripts/pg-local.ts start` to spin up an isolated PostgreSQL instance inside `.cache/pgdata`).
2. Install dependencies:
   ```bash
   bun install
   ```
3. Run migrations and seed fictional demo data:
   ```bash
   bun run db:migrate
   bun run db:seed
   ```
4. Start API, Web, and Worker:
   ```bash
   bun run dev
   ```
5. Run verification suite:
   ```bash
   bun run typecheck
   bun run lint
   bun run test
   bun run build
   bun run test:e2e
   ```

## Fictional Demo Accounts (Development Only)

All demo accounts are clearly labeled in the UI and use fictional Sri Lankan institutions (*Serendib Scholars Academy* and *Lanka Horizon Montessori*):

- **Institution Owner:** `owner@serendib.demo.lk` / `DemoPass#2026!`
- **Branch Admin:** `admin.colombo@serendib.demo.lk` / `DemoPass#2026!`
- **Teacher:** `teacher.nimal@serendib.demo.lk` / `DemoPass#2026!`
- **Parent / Guardian:** `parent.kavitha@serendib.demo.lk` / `DemoPass#2026!`
- **Platform Super Admin:** `superadmin@educationos.demo.lk` / `DemoPass#2026!`
- **Second Tenant Owner (isolation testing):** `owner@horizon.demo.lk` / `DemoPass#2026!`

> **Safety & Privacy Notice:** Never commit `.env` or real credentials. All external providers (SMS, WhatsApp, Email, Payments, Storage, AI Voice) run on safe mock adapters in development.

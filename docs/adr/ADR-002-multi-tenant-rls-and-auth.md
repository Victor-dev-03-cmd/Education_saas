# ADR-002: Better Auth + Server-Verified Multi-Tenant RBAC + PostgreSQL RLS

- **Status:** Accepted
- **Date:** 2026-11-30

## Context
Multi-tenant Education ERP holds minor student records, custody restrictions, and financial ledgers. Relying solely on client headers or ad-hoc custom authentication risks cross-tenant leaks and auth flaws.

## Decision
1. Use **Better Auth** with Drizzle PostgreSQL adapter for password hashing (`scrypt`), HTTP-only cookie sessions, session revocation, and optional TOTP MFA.
2. Separate global identity (`users`, `auth_sessions`) from tenant authorization (`memberships`, `roles`, `permissions`, `role_permissions`).
3. Enforce tenant isolation in three layers: Hono middleware membership verification, Drizzle tenant-scoped repository queries, and PostgreSQL Row-Level Security (`app.current_institution_id`).
4. Explicitly block `platform_super_admin` from automatic reads of private student `location_samples`.

# ADR-001: Modular Monolith on Bun, Hono, Next.js, and PostgreSQL

- **Status:** Accepted
- **Date:** 2026-11-30

## Context
Development runs on low-RAM Ubuntu hardware (~4–8 GB RAM) with constrained primary disk space and a target market (Sri Lanka) dominated by mobile users on variable 3G/4G networks.

## Decision
1. Use a **Bun Workspace modular monolith**: `apps/web` (Next.js App Router PWA), `apps/api` (Bun + Hono.js), `apps/worker` (Bun durable outbox worker), and shared TypeScript packages (`config`, `contracts`, `database`, `security`, `auth`, `domain`, `i18n`, `ui`).
2. Use **PostgreSQL + Drizzle ORM** as the sole primary data store, including transactional outbox (`event_outbox`) and durable background jobs (`background_jobs`), avoiding mandatory Docker, Redis, Kafka, or Elasticsearch.
3. Keep business logic inside `packages/domain` exposed via Hono API; `apps/web` proxies `/api/*` same-origin to `apps/api`.

## Consequences
- Fast local startup, small RAM footprint, single source of truth for types (`packages/contracts`), and clean horizontal extraction boundaries for AI voice inference (EDU-11) and native companion APIs (EDU-12).

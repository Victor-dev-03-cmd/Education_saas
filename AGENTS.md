# AGENTS.md — EducationOS Engineering Guidelines

## Project Identity & Isolation
- **Project:** EducationOS (independent multi-tenant Education ERP & Student Safety SaaS).
- **Root:** `/media/laxsan_victor/91ea15bd-99fa-493d-9391-fc587b9350a5/home/laxsan-victor/education-saas`
- **Strict Isolation:** Never access, modify, import from, or share databases/configs with `marketing_app`, `SnapAttend`, or `SLBusinessIndex`.
- **Storage Rule:** Keep all caches (`.cache/bun`, `.cache/pgdata`, `.cache/playwright`, `.cache/tmp`), `node_modules`, and build outputs on the secondary hard drive (`/dev/sda2`).

## Architecture Rules
1. **Modular Monolith:** Keep business logic in `packages/domain` exposed through `apps/api` (Hono.js). `apps/web` (Next.js) handles rendering, UX, PWA shell, and proxies `/api/*` same-origin to `apps/api`.
2. **Server-Side Tenant Isolation:** Never trust a client-provided `institutionId` header or body field as authorization proof. Always derive tenant membership from the authenticated user's verified `memberships` record and set PostgreSQL RLS session variables (`app.current_institution_id`, `app.current_user_id`, `app.is_platform_admin`) inside transactions.
3. **Child Safety & Location Privacy:**
   - Platform Super Admins NEVER get automatic access to private student GPS coordinates (`location_samples`).
   - Browser PWA NEVER claims continuous background GPS after browser close/lock; foreground GPS is explicitly marked as foreground/estimated and separate from verified arrival/departure events.
   - All location requests require verified guardian relationship, access logging (`location_access_logs`), and safeguarding checks.
4. **Monetary Precision:** Always store monetary values in integer minor units (Sri Lankan cents, `BIGINT` / `INTEGER`, where `100 = LKR 1.00`) and enforce balanced double-entry journal postings (`SUM(debit) == SUM(credit)`). Never delete posted accounting entries.
5. **Low-Memory & Mobile-First Discipline:** Target 8 GB (or 4 GB + swap) Ubuntu dev hardware and low-end Android devices. Avoid heavy dependencies, Docker/Redis/Kafka, or Express.js.
6. **External Services:** Use safe mock adapters in dev/test. Never send real SMS/WhatsApp/emails, deploy publicly, or activate paid services without explicit owner approval.

## Acceptance Gates Before Completing Any Milestone
- `bun run typecheck`
- `bun run lint`
- `bun run test` (unit + integration + security)
- `bun run build`
- `bun run test:e2e` (Playwright mobile `390x844` + desktop `1280x800` screenshots)
- Update `docs/HANDOFF_LATEST.md`

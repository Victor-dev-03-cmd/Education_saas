# System Architecture — EducationOS

## 1. Architectural Style
EducationOS is a **mobile-first, multi-tenant modular monolith** optimized for low-memory development hardware (Ubuntu, ~4–8 GB RAM) and low-bandwidth Sri Lankan mobile networks (3G/4G on budget Android & iOS Safari devices).

```mermaid
flowchart TB
  subgraph Clients["Clients (Mobile-First)"]
    PWA["Next.js PWA\n(Android / iOS Safari / Desktop)\nOffline App Shell + IndexedDB"]
    APK["Future React Native + Expo APK\n(Background Location & Native Push)\n[EDU-12 Boundary]"]
  end

  subgraph WebTier["Web Tier (apps/web)"]
    Next["Next.js App Router\nSSR + Same-Origin /api/* Proxy\nService Worker + Web Manifest"]
  end

  subgraph ApiTier["API Tier (apps/api — Bun + Hono)"]
    Auth["Better Auth\nHTTP-only Cookies + MFA + Revocation"]
    Guard["Tenant & RBAC Guard\nMembership + Permission Enforcement"]
    Routes["REST + OpenAPI 3.1 Routes\n(/api/v1/*, /health, /ready, /docs)"]
    Domain["Domain Services & Repositories\n(packages/domain)"]
  end

  subgraph WorkerTier["Async Tier (apps/worker — Bun)"]
    Outbox["Transactional Outbox Poller"]
    Jobs["Durable Background Job Runner\n(Retries + Idempotency)"]
  end

  subgraph DataTier["Data & Storage"]
    PG[("PostgreSQL\nDrizzle ORM + Tenant RLS\n39 Core Entities")]
    Obj["Private Object Storage\n(S3/R2 Signed URLs / Dev Mock)"]
  end

  subgraph External["Provider-Neutral Adapters (Dev Mocks)"]
    Msg["Web Push / SMS / WhatsApp / Email"]
    Pay["LKR Payment Gateway Adapter"]
    Voice["AI Voice Receptionist Gateway\n(CPU-first ONNX / SIP — EDU-11)"]
  end

  PWA --> Next
  Next -->|"Same-origin proxy"| Routes
  APK -.->|"Bearer / Device Token (EDU-12)"| Routes
  Routes --> Auth
  Routes --> Guard
  Guard --> Domain
  Domain --> PG
  Domain --> Obj
  Outbox --> PG
  Jobs --> PG
  Jobs --> Msg
  Domain --> Pay
  Routes -.-> Voice
```

## 2. Multi-Tenant Hierarchy & Isolation
```
Platform
 └── Institution (Tenant root — isolated data, branding, currency, timezone)
      ├── Subscription & Feature Entitlements
      ├── Branch (Physical campus / tuition centre location)
      │    ├── Academic Year
      │    │    └── Class / Batch
      │    │         └── Enrollment ──> Student <──> Guardian(s)
      │    └── Staff / Teacher Assignments
      └── Accounting Ledger (Chart of Accounts, Journals, Invoices, Payments)
```

### Defense-in-Depth Tenant Isolation
1. **Session Layer:** Authenticated `userId` comes strictly from Better Auth verified HTTP-only session cookies.
2. **Membership Verification:** Every tenant-scoped route resolves active `memberships` from PostgreSQL for `(userId, activeInstitutionId)`. Client-supplied institution IDs are treated purely as a *requested context selector*, never as authorization proof — verified against the user's actual `memberships` rows.
3. **Query & Schema Layer:** Every tenant-owned table includes `institution_id NOT NULL REFERENCES institutions(id)` with composite indexes `(institution_id, ...)`.
4. **Database RLS Layer:** PostgreSQL Row-Level Security policies are defined on tenant-scoped tables using `current_setting('app.current_institution_id', true)`.
5. **Sensitive Data Segregation:** `location_samples` and `location_requests` explicitly exclude `platform_super_admin` from automatic reads; access requires verified guardian/safeguarding relationship and writes an immutable `location_access_logs` entry.

## 3. Same-Origin Proxy & Cookie Security
`apps/web` proxies `/api/*` requests directly to `apps/api` (`API_URL`) via Next.js route/rewrite proxy so browsers communicate strictly with a single origin (`APP_URL`). This eliminates cross-site cookie friction on iOS Safari (ITP), simplifies CSRF protection (`SameSite=Lax`, `HttpOnly`, `Secure` in prod, strict `Origin`/`Referer` check on state-changing requests), and avoids exposing internal API hostnames to browsers.

## 4. Transactional Outbox & Durable Worker
State transitions (admissions, attendance check-ins, safety events, fee payments) write domain records and `event_outbox` rows in the **same PostgreSQL transaction**. `apps/worker` polls `event_outbox` and `background_jobs` using `FOR UPDATE SKIP LOCKED` with exponential backoff and idempotency keys — eliminating mandatory Redis or Kafka dependencies on 4–8 GB hardware.

## 5. Deployment Topology (Vendor-Neutral)
- **Web (`apps/web`):** Managed Next.js host (e.g., Vercel or Node/Bun container).
- **API (`apps/api`):** Persistent Bun-compatible container/VM (Fly.io, Railway, Render, or Ubuntu VPS).
- **Worker (`apps/worker`):** Persistent Bun background process (never run inside serverless request handlers).
- **Database:** Managed PostgreSQL 16/17 with automated daily backups and point-in-time recovery.
- **Object Storage:** Private S3/R2 bucket with short-lived pre-signed URLs (no public student files).
- **AI Voice Inference (EDU-11):** Separate CPU-first Python/ONNX service accessed via scoped credentials.

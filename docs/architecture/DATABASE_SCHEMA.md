# Database Architecture & ER Diagram — EducationOS

## 1. Design Principles
- **Engine:** PostgreSQL 16/17 with Drizzle ORM and versioned SQL migrations (`packages/database/drizzle/`).
- **Tenant Scoping:** Every institution-owned table carries `institution_id UUID NOT NULL REFERENCES institutions(id)` and composite indexes `(institution_id, id)` or `(institution_id, created_at)`.
- **Row-Level Security (RLS):** Enabled on tenant tables using `current_setting('app.current_institution_id', true)` via `withTenantContext()` helpers.
- **Money Representation:** Integer minor units (`bigint` in Sri Lankan cents, e.g. `150000 = LKR 1,500.00`). Double-entry accounting enforces `debit_minor >= 0`, `credit_minor >= 0`, and balanced `journal_entries`.
- **Documents & Media:** Never store binary blobs in PostgreSQL. Store object keys, SHA-256 hashes, MIME types, and metadata referencing private object storage.
- **Immutability:** `audit_logs`, `location_access_logs`, and posted `journal_entries` / `journal_lines` are append-only; corrections use explicit reversal entries.

## 2. Entity-Relationship Diagram (Core 39+ Entities)

```mermaid
erDiagram
  institutions ||--o{ branches : has
  institutions ||--o{ subscriptions : subscribes
  institutions ||--o{ memberships : scopes
  institutions ||--o{ academic_years : runs
  institutions ||--o{ students : enrolls
  institutions ||--o{ guardians : registers
  institutions ||--o{ teachers : employs
  institutions ||--o{ accounts : maintains

  users ||--o{ memberships : holds
  users ||--o{ auth_sessions : owns
  users ||--o{ auth_accounts : links
  roles ||--o{ memberships : grants
  roles ||--o{ role_permissions : includes
  permissions ||--o{ role_permissions : assigned_to

  branches ||--o{ classes : hosts
  branches ||--o{ admissions : receives
  academic_years ||--o{ classes : organizes
  subjects ||--o{ classes : taught_in
  teachers ||--o{ classes : leads

  students ||--o{ enrollments : participates
  classes ||--o{ enrollments : contains
  students ||--o{ student_guardians : cared_by
  guardians ||--o{ student_guardians : cares_for
  students ||--o{ admissions : admitted_via

  classes ||--o{ attendance_sessions : tracks
  attendance_sessions ||--o{ attendance_records : records
  students ||--o{ attendance_records : marked_in

  students ||--o{ journey_sessions : travels
  journey_sessions ||--o{ journey_events : logs
  students ||--o{ location_requests : target_of
  guardians ||--o{ location_requests : initiates
  location_requests ||--o{ location_samples : collects
  students ||--o{ location_access_logs : audited_for

  institutions ||--o{ fee_structures : defines
  students ||--o{ invoices : billed
  invoices ||--o{ invoice_items : itemized_by
  invoices ||--o{ payment_allocations : settled_by
  payments ||--o{ payment_allocations : allocates
  payments ||--o{ refunds : refunded_by

  journal_entries ||--o{ journal_lines : balances
  accounts ||--o{ journal_lines : posted_to

  institutions ||--o{ conversations : hosts
  conversations ||--o{ messages : contains
  users ||--o{ notifications : receives
  notifications ||--o{ notification_deliveries : dispatches
  institutions ||--o{ event_outbox : emits
  institutions ||--o{ background_jobs : schedules
  institutions ||--o{ audit_logs : audits
```

## 3. Core Entity Groups (Implemented in `packages/database/src/schema.ts`)

1. **Identity & Auth:** `users`, `auth_sessions`, `auth_accounts`, `auth_verifications`, `auth_two_factor`
2. **Tenancy & RBAC:** `institutions`, `branches`, `roles`, `permissions`, `role_permissions`, `memberships`, `subscriptions`
3. **Academic & People:** `academic_years`, `subjects`, `teachers`, `classes`, `students`, `guardians`, `student_guardians`, `admissions`, `enrollments`
4. **Attendance:** `attendance_sessions`, `attendance_records`
5. **Student Safety & Location:** `journey_sessions`, `journey_events`, `location_requests`, `location_samples`, `location_access_logs`
6. **Fees & Double-Entry Accounting:** `fee_structures`, `invoices`, `invoice_items`, `payments`, `payment_allocations`, `refunds`, `accounts`, `journal_entries`, `journal_lines`
7. **Communication & Reliability:** `conversations`, `messages`, `notifications`, `notification_deliveries`, `event_outbox`, `background_jobs`, `audit_logs`

## 4. Retention & Safeguarding Policies
- `location_samples`: Short configurable retention per institution (default **72 hours**, hard cap **30 days**), purged by `apps/worker`.
- `location_access_logs` & `audit_logs`: Immutable compliance trail retained according to institution safeguarding rules (default **2 years**).
- `student_guardians`: Supports `verification_status`, `custody_restriction_flag`, `location_access_revoked_at`, and `is_primary_guardian` for disputed custody safeguarding.

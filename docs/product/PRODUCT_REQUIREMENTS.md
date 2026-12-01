# Product Requirements Document — EducationOS

## 1. Target Market & Localization
- **Primary Market:** Sri Lanka — tuition centres, private education centres, schools, colleges, Montessori institutions, vocational centres, and multi-branch academies.
- **Defaults:** Currency `LKR` (stored as minor units / cents), Timezone `Asia/Colombo` (`UTC+05:30`).
- **Languages:** English (`en`), Tamil (`ta`), Sinhala (`si`) with multilingual typography (`Noto Sans`, `Noto Sans Tamil`, `Noto Sans Sinhala`).
- **Primary Form Factor:** Smartphone browsers (Android Chrome, iPhone Safari) + installable Progressive Web App (PWA), with adaptive tablet/desktop layouts.

## 2. User Roles (10 Built-in Roles)
1. `platform_super_admin` — SaaS platform operations (explicitly **denied** automatic student GPS access)
2. `institution_owner` — Full institution & multi-branch control
3. `branch_admin` — Single/assigned branch operations
4. `teacher` — Classes, attendance, academics, parent messaging
5. `admission_officer` — Applications, student enrollment, guardian verification
6. `accountant` — Fees, invoicing, double-entry ledger, payroll, daily closing
7. `parent_guardian` — Linked student attendance, safety status, verified location finder, fees, messaging
8. `student` — Schedule, attendance, consent visibility, study materials
9. `transport_coordinator` — Journey check-ins & transport coordination
10. `support_staff` — Gate QR check-in & front-desk operations

## 3. Core Modules (A–L)
- **A. Institution Management:** Onboarding, multi-branch setup, academic years, classes/subjects, branding (`primaryColor`), working hours, subscriptions & entitlements.
- **B. Student Admission:** Online/manual forms, opaque QR student IDs, guardian linkage & verification, private document metadata, transfer/promotion/withdrawal.
- **C. Smart Attendance:** QR check-in/out, teacher marking, late/absence detection, offline IndexedDB queue & duplicate prevention, parent notifications.
- **D. Student Safety Engine:** Explicit journey state machine (`scheduled`, `journey_started`, `in_transit`, `arrival_pending_confirmation`, `arrival_confirmed`, `late_or_overdue`, `institution_departure`, `home_arrival_confirmed`, `journey_completed`, `location_unavailable`). Clearly separates verified confirmation from GPS estimates.
- **E. Immediate Location Finder:** Verified guardian-only, journey-scoped, age-appropriate consent, reauthentication, immutable access logs, disputed custody lock, short retention, no covert tracking, never fabricates live GPS.
- **F. Fees Management:** Admission, monthly, subject, term, custom structures, partial payments, discounts/scholarships, LKR receipts, refunds, gateway adapters.
- **G. Financial Accounting:** Double-entry general ledger, chart of accounts, balanced journal postings, reversals (no silent deletes), P&L, Balance Sheet, daily closing.
- **H. Parent–Teacher Communication:** Scoped private threads, institution/class announcements, leave/meeting requests, emergency alerts.
- **I. Notification & Automation Engine:** Durable outbox + job worker, Web Push / SMS / WhatsApp / Email adapters (dev mocks), quiet hours, language preferences, idempotency.
- **J. Academic Management:** Timetables, exams, marks/grades, report cards, homework, materials.
- **K. AI Voice Receptionist:** Provider-neutral voice API contract (Tamil/Sinhala/English), institution-approved knowledge only, identity verification for private data, CPU-first target (unverified until benchmarked).
- **L. Advanced Extension Boundaries:** Transport, library, inventory, hostel, LMS, marketing, payroll, multi-branch analytics (deferred until core stability).

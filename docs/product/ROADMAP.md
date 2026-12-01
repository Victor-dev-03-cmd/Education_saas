# Development Roadmap — EducationOS

| Phase | Milestone | Scope | Status |
|---|---|---|---|
| **EDU-00** | Architecture & Repository Foundation | Independent Git repo, Bun workspace, architecture & ER docs, PostgreSQL + Drizzle schema (39 entities) & migrations, seed data, health/readiness endpoints, CI & test harness | In Progress |
| **EDU-01** | Authentication, Institutions, Tenancy, Roles | Better Auth HTTP-only sessions, MFA hooks, session revocation, 10 roles + permission matrix, multi-tenant institution/branch management, RLS enforcement, cross-tenant security tests | In Progress |
| **EDU-02** | Mobile-First Dashboard & PWA | Next.js App Router mobile-first UI, Web App Manifest, Service Worker offline app shell, IndexedDB helper, role-specific bottom navigation & adaptive desktop sidebar, EN/TA/SI language switcher, Playwright mobile + desktop verification | In Progress |
| **EDU-03** | Student Admission & Guardian Management | Online/manual admissions, approval workflow, opaque QR Student ID, verified multi-guardian links, private object storage upload | Planned |
| **EDU-04** | Attendance & Offline Synchronization | QR check-in/out, teacher marking, offline IndexedDB sync queue, duplicate prevention, correction workflow | Planned |
| **EDU-05** | Student Safety & Location Request Foundation | Journey state machine, verified arrival/departure vs foreground GPS estimates, guardian location request with reauth & safeguarding controls | Planned |
| **EDU-06** | Fees, Billing, Receipts | Fee structures, recurring LKR invoices, partial payments, discounts, digital receipts, mock gateway adapter | Planned |
| **EDU-07** | Financial Accounting | Double-entry chart of accounts, balanced journal postings, reversals, cash book, P&L, Balance Sheet, daily closing | Planned |
| **EDU-08** | Parent–Teacher Communication | Scoped threads, institution/class announcements, leave/meeting requests, read status | Planned |
| **EDU-09** | Notifications & Automation | Durable worker dispatch, Web Push, SMS/WhatsApp/Email provider adapters, quiet hours, templates | Planned |
| **EDU-10** | Academic Management | Timetables, exams, marks/grades, report cards, assignments | Planned |
| **EDU-11** | AI Voice Integration & Receptionist | Provider-neutral multilingual Voice API adapter, institution KB retrieval, enquiry capture | Planned |
| **EDU-12** | Native Student Safety Companion APK | React Native + Expo companion for authorized background location, geofencing & native push | Planned |
| **EDU-13** | Advanced ERP & Subscription Billing | SaaS subscription enforcement, payroll, transport, library, analytics | Planned |
| **EDU-14** | Security Audit, Performance Testing & Pilot Release | Full OWASP review, slow-3G/low-end Android Core Web Vitals measurement, pilot readiness | Planned |

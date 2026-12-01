# ADR-003: Mobile-First PWA and Future Native Companion Boundary

- **Status:** Accepted
- **Date:** 2026-11-30

## Context
Browser PWAs on Android and iOS Safari cannot reliably perform continuous background GPS tracking once closed or locked.

## Decision
1. Deliver the primary SaaS platform as an installable **Next.js PWA** with offline app shell, IndexedDB caching, Web App Manifest, and role-specific mobile navigation.
2. In the web PWA, student safety uses manual confirmation, QR check-in/out, teacher verification, and optional explicit foreground GPS labeled with accuracy and timestamp — never claiming continuous background tracking.
3. Design versioned REST DTOs in `packages/contracts` so a future **React Native + Expo Student Safety Companion APK (EDU-12)** can integrate authorized background location, geofencing, and native push without redesigning core backend models.

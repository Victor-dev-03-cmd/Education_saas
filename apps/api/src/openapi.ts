export function buildOpenApiSpec(apiUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "EducationOS REST API",
      version: "0.1.0",
      description:
        "Mobile-first Multi-Tenant Education ERP & Student Safety SaaS API (Sri Lanka — LKR, Asia/Colombo, EN/TA/SI). Built on Bun + Hono + PostgreSQL RLS.",
    },
    servers: [{ url: apiUrl, description: "EducationOS API" }],
    paths: {
      "/health": {
        get: {
          summary: "Liveness check",
          responses: { "200": { description: "API process is alive" } },
        },
      },
      "/ready": {
        get: {
          summary: "Readiness probe verifying PostgreSQL connectivity",
          responses: {
            "200": { description: "Ready" },
            "503": { description: "Degraded / database unreachable" },
          },
        },
      },
      "/api/auth/sign-in/email": {
        post: {
          summary: "Sign in with email & password (Better Auth HTTP-only cookie)",
          responses: { "200": { description: "Authenticated session cookie set" } },
        },
      },
      "/api/auth/sign-out": {
        post: {
          summary: "Sign out and revoke active session",
          responses: { "200": { description: "Signed out" } },
        },
      },
      "/api/v1/auth/me": {
        get: {
          summary: "Current user, active institution, memberships, and permissions",
          responses: { "200": { description: "AuthMeDto" }, "401": { description: "Unauthorized" } },
        },
      },
      "/api/v1/auth/switch-institution": {
        post: {
          summary: "Switch active institution after server-side membership verification",
          responses: { "200": { description: "Updated AuthMeDto" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/auth/sessions": {
        get: {
          summary: "List active sessions for current user",
          responses: { "200": { description: "Session list" } },
        },
      },
      "/api/v1/auth/sessions/revoke-all": {
        post: {
          summary: "Revoke all active sessions for current user",
          responses: { "200": { description: "Revoked count" } },
        },
      },
      "/api/v1/institutions": {
        post: {
          summary: "Register a new institution with default branch and chart of accounts",
          responses: { "201": { description: "Created institution" } },
        },
      },
      "/api/v1/institutions/current": {
        get: {
          summary: "Get active institution profile and subscription",
          responses: { "200": { description: "Institution details" } },
        },
        patch: {
          summary: "Update active institution profile and branding",
          responses: { "200": { description: "Updated institution" } },
        },
      },
      "/api/v1/branches": {
        get: {
          summary: "List branches in active institution (server-side paginated)",
          responses: { "200": { description: "Paginated branches" } },
        },
        post: {
          summary: "Create branch in active institution",
          responses: { "201": { description: "Created branch" } },
        },
      },
      "/api/v1/memberships": {
        get: {
          summary: "List memberships & roles in active institution",
          responses: { "200": { description: "Memberships list" } },
        },
        post: {
          summary: "Assign or invite a user role in active institution",
          responses: { "201": { description: "Created membership" } },
        },
      },
      "/api/v1/roles": {
        get: {
          summary: "List built-in roles and permission matrix",
          responses: { "200": { description: "Roles list" } },
        },
      },
      "/api/v1/dashboard": {
        get: {
          summary: "Role-specific mobile-first dashboard payload",
          responses: { "200": { description: "DashboardPayloadDto" } },
        },
      },
      "/api/v1/safety/students/{studentId}/latest": {
        get: {
          summary: "Child-safeguarded student location status (blocks platform admins & logs all reads)",
          responses: {
            "200": { description: "Location status or truthful location_unavailable" },
            "403": { description: "Safeguarding policy denial" },
          },
        },
      },
    },
  };
}

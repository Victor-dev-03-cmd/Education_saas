import type { PermissionCode, RoleCode } from "@education-os/contracts";
import { auditLogs, type Database } from "@education-os/database";

export const ROLE_PERMISSIONS: Record<RoleCode, readonly PermissionCode[]> = {
  platform_super_admin: [
    "platform:manage",
    "institution:read",
    "institution:manage",
    "branch:read",
    "branch:manage",
    "membership:read",
    "membership:manage",
    "audit:read",
  ],
  institution_owner: [
    "institution:read",
    "institution:manage",
    "branch:read",
    "branch:manage",
    "membership:read",
    "membership:manage",
    "student:read",
    "student:manage",
    "admission:review",
    "attendance:read",
    "attendance:mark",
    "safety:read_status",
    "safety:verify_checkin",
    "fees:read",
    "fees:manage",
    "accounting:read",
    "accounting:post",
    "communication:read",
    "communication:send",
    "academics:read",
    "academics:manage",
    "audit:read",
  ],
  branch_admin: [
    "institution:read",
    "branch:read",
    "branch:manage",
    "membership:read",
    "membership:manage",
    "student:read",
    "student:manage",
    "admission:review",
    "attendance:read",
    "attendance:mark",
    "safety:read_status",
    "safety:verify_checkin",
    "fees:read",
    "fees:manage",
    "communication:read",
    "communication:send",
    "academics:read",
    "academics:manage",
    "audit:read",
  ],
  teacher: [
    "institution:read",
    "branch:read",
    "student:read",
    "attendance:read",
    "attendance:mark",
    "safety:read_status",
    "safety:verify_checkin",
    "communication:read",
    "communication:send",
    "academics:read",
    "academics:manage",
  ],
  admission_officer: [
    "institution:read",
    "branch:read",
    "student:read",
    "student:manage",
    "admission:review",
    "communication:read",
    "communication:send",
  ],
  accountant: [
    "institution:read",
    "branch:read",
    "student:read",
    "fees:read",
    "fees:manage",
    "accounting:read",
    "accounting:post",
    "audit:read",
  ],
  parent_guardian: [
    "institution:read",
    "attendance:read",
    "safety:read_status",
    "location:request_guardian",
    "fees:read",
    "communication:read",
    "communication:send",
    "academics:read",
  ],
  student: [
    "institution:read",
    "attendance:read",
    "safety:read_status",
    "academics:read",
    "communication:read",
  ],
  transport_coordinator: [
    "institution:read",
    "branch:read",
    "student:read",
    "safety:read_status",
    "safety:verify_checkin",
    "communication:read",
  ],
  support_staff: [
    "institution:read",
    "branch:read",
    "attendance:read",
    "attendance:mark",
    "safety:verify_checkin",
  ],
};

export function getPermissionsForRole(roleCode: RoleCode): PermissionCode[] {
  return [...ROLE_PERMISSIONS[roleCode]];
}

export function hasPermission(roleCode: RoleCode | null | undefined, permission: PermissionCode): boolean {
  if (!roleCode) return false;
  return ROLE_PERMISSIONS[roleCode].includes(permission);
}

export interface LocationAccessEvaluationInput {
  actorRoleCode: RoleCode;
  isVerifiedGuardian: boolean;
  custodyRestrictionFlag: boolean;
  locationAccessRevokedAt: Date | null;
  lastReauthAt: Date | null;
  now?: Date;
  maxReauthAgeMinutes?: number;
}

export interface LocationAccessDecision {
  allowed: boolean;
  reason: string;
}

export function evaluateStudentLocationAccess(
  input: LocationAccessEvaluationInput,
): LocationAccessDecision {
  if (input.actorRoleCode === "platform_super_admin") {
    return {
      allowed: false,
      reason: "PLATFORM_ADMIN_GPS_FORBIDDEN",
    };
  }

  if (input.actorRoleCode !== "parent_guardian" && input.actorRoleCode !== "student") {
    return {
      allowed: false,
      reason: "ROLE_NOT_AUTHORIZED_FOR_GPS",
    };
  }

  if (input.actorRoleCode === "parent_guardian") {
    if (!input.isVerifiedGuardian) {
      return { allowed: false, reason: "GUARDIAN_NOT_VERIFIED" };
    }
    if (input.custodyRestrictionFlag) {
      return { allowed: false, reason: "CUSTODY_SAFEGUARDING_RESTRICTION" };
    }
    if (input.locationAccessRevokedAt) {
      return { allowed: false, reason: "GUARDIAN_LOCATION_ACCESS_REVOKED" };
    }
    const maxAgeMin = input.maxReauthAgeMinutes ?? 15;
    const now = input.now ?? new Date();
    if (!input.lastReauthAt || now.getTime() - input.lastReauthAt.getTime() > maxAgeMin * 60_000) {
      return { allowed: false, reason: "REAUTHENTICATION_REQUIRED" };
    }
  }

  return { allowed: true, reason: "AUTHORIZED" };
}

export function validateOriginHeader(
  method: string,
  originHeader: string | null | undefined,
  allowedOrigins: string[],
  requestHost?: string | null,
): boolean {
  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  if (safeMethods.has(method.toUpperCase())) return true;
  if (!originHeader) return true;
  try {
    const parsedOrigin = new URL(originHeader);
    const normalized = parsedOrigin.origin;
    if (requestHost && parsedOrigin.host.toLowerCase() === requestHost.trim().toLowerCase()) {
      return true;
    }
    return allowedOrigins.some((allowed) => {
      try {
        return new URL(allowed).origin === normalized;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, nowMs: number = Date.now()): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const cutoff = nowMs - this.windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.buckets.set(key, timestamps);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    timestamps.push(nowMs);
    this.buckets.set(key, timestamps);
    if (this.buckets.size > 5000) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey) this.buckets.delete(firstKey);
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
      retryAfterSeconds: 0,
    };
  }
}

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "cookie",
  "authorization",
  "secret",
  "latitude",
  "longitude",
  "lat",
  "lng",
  "phone",
]);

export function redactSensitiveData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSensitiveData(v);
      }
    }
    return out;
  }
  return value;
}

export function logStructured(
  level: "info" | "warn" | "error",
  message: string,
  meta: Record<string, unknown> = {},
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    service: "education-os",
    message,
    ...((redactSensitiveData(meta) as Record<string, unknown>) ?? {}),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export async function recordAuditLog(
  db: Database,
  entry: {
    institutionId: string | null;
    actorUserId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
  },
): Promise<void> {
  await db.insert(auditLogs).values({
    institutionId: entry.institutionId,
    actorUserId: entry.actorUserId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    metadataJson: (redactSensitiveData(entry.metadata ?? {}) as Record<string, unknown>) ?? {},
    ipAddress: entry.ipAddress ?? null,
  });
}

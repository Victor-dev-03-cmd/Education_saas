import { z } from "zod";

export const LOCALES = ["en", "ta", "si"] as const;
export type Locale = (typeof LOCALES)[number];
export const localeSchema = z.enum(LOCALES);

export const ROLE_CODES = [
  "platform_super_admin",
  "institution_owner",
  "branch_admin",
  "teacher",
  "admission_officer",
  "accountant",
  "parent_guardian",
  "student",
  "transport_coordinator",
  "support_staff",
] as const;
export type RoleCode = (typeof ROLE_CODES)[number];
export const roleCodeSchema = z.enum(ROLE_CODES);

export const PERMISSION_CODES = [
  "platform:manage",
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
  "location:request_guardian",
  "fees:read",
  "fees:manage",
  "accounting:read",
  "accounting:post",
  "communication:read",
  "communication:send",
  "academics:read",
  "academics:manage",
  "audit:read",
] as const;
export type PermissionCode = (typeof PERMISSION_CODES)[number];

export const INSTITUTION_TYPES = [
  "tuition_centre",
  "private_education_centre",
  "school",
  "college",
  "montessori",
  "vocational",
  "multi_branch_academy",
] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

export const JOURNEY_STATES = [
  "scheduled",
  "journey_started",
  "in_transit",
  "arrival_pending_confirmation",
  "arrival_confirmed",
  "late_or_overdue",
  "institution_departure",
  "home_arrival_confirmed",
  "journey_completed",
  "location_unavailable",
] as const;
export type JourneyState = (typeof JOURNEY_STATES)[number];
export const journeyStateSchema = z.enum(JOURNEY_STATES);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex value like #0F766E");

export const createInstitutionSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  institutionType: z.enum(INSTITUTION_TYPES).default("tuition_centre"),
  primaryColor: hexColorSchema.default("#0F766E"),
  defaultLocale: localeSchema.default("en"),
  defaultBranchName: z.string().trim().min(2).max(120).default("Main Branch"),
  defaultBranchCity: z.string().trim().min(2).max(80).default("Colombo"),
  phone: z.string().trim().max(30).optional(),
  email: z.string().email().optional(),
});
export type CreateInstitutionInput = z.infer<typeof createInstitutionSchema>;

export const updateInstitutionSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  institutionType: z.enum(INSTITUTION_TYPES).optional(),
  primaryColor: hexColorSchema.optional(),
  defaultLocale: localeSchema.optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  email: z.string().email().nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
});
export type UpdateInstitutionInput = z.infer<typeof updateInstitutionSchema>;

export const createBranchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, "Code must be uppercase alphanumeric"),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
});
export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export const createMembershipSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(2).max(120).optional(),
  roleCode: roleCodeSchema.refine((r) => r !== "platform_super_admin", {
    message: "Cannot assign platform_super_admin via institution membership endpoint",
  }),
  branchId: z.string().uuid().nullable().optional(),
});
export type CreateMembershipInput = z.infer<typeof createMembershipSchema>;

export const switchInstitutionSchema = z.object({
  institutionId: z.string().uuid(),
});

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export const studentIdSignInSchema = z.object({
  studentId: z.string().trim().min(3).max(40),
  password: z.string().min(6).max(128),
});
export type StudentIdSignInInput = z.infer<typeof studentIdSignInSchema>;

export const publicRegisterInstitutionSchema = z.object({
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email(),
  ownerPhone: z.string().trim().min(7).max(30),
  password: z.string().min(8).max(128),
  institutionName: z.string().trim().min(2).max(160),
  institutionType: z.enum(INSTITUTION_TYPES).default("tuition_centre"),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(300).optional(),
  defaultLocale: localeSchema.default("en"),
  primaryColor: hexColorSchema.default("#0071E3"),
});
export type PublicRegisterInstitutionInput = z.infer<typeof publicRegisterInstitutionSchema>;

export const publicRoleSignupSchema = z.object({
  role: z.enum(["teacher", "parent_guardian"]),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(30),
  password: z.string().min(8).max(128),
  institutionSlug: z.string().trim().max(80).optional(),
  studentIdCode: z.string().trim().max(40).optional(),
});
export type PublicRoleSignupInput = z.infer<typeof publicRoleSignupSchema>;

export const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  branchId: z.string().uuid().optional(),
  gradeLevel: z.string().trim().max(40).optional(),
  dateOfBirth: z.string().optional(),
  guardianName: z.string().trim().min(2).max(140),
  guardianPhone: z.string().trim().min(7).max(30),
  studentPassword: z.string().min(6).max(128).default("Student#2026"),
});
export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export const submitSubscriptionPaymentSchema = z.object({
  paymentCategory: z.enum(["institution_monthly", "student_portal_monthly"]),
  studentId: z.string().uuid().optional(),
  method: z.enum(["bank_transfer", "card", "cash"]).default("bank_transfer"),
  referenceNumber: z.string().trim().min(3).max(80),
  notes: z.string().trim().max(300).optional(),
});
export type SubmitSubscriptionPaymentInput = z.infer<typeof submitSubscriptionPaymentSchema>;

export const PLATFORM_PRICING_LKR = {
  INSTITUTION_MONTHLY_MINOR: 300_000, // LKR 3,000.00 / month
  STUDENT_PORTAL_MONTHLY_MINOR: 50_000, // LKR 500.00 / month per student
  INSTITUTION_REGISTRATION_MINOR: 0, // Free
  STUDENT_CREATION_MINOR: 0, // Free for institution to add students
} as const;

/**
 * Future React Native + Expo Student Safety Companion telemetry contract (EDU-12).
 * Explicitly distinguishes browser foreground estimates from native companion samples
 * and never equates GPS alone with physical arrival verification.
 */
export const locationSampleContractSchema = z.object({
  studentId: z.string().uuid(),
  journeySessionId: z.string().uuid().nullable(),
  source: z.enum(["web_foreground_gps", "native_companion_gps", "manual_checkin", "qr_gate"]),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  accuracyMeters: z.number().min(0).max(50000).nullable(),
  observedAt: z.string().datetime(),
  isConfirmedArrival: z.boolean(),
});
export type LocationSampleContract = z.infer<typeof locationSampleContractSchema>;

export interface MembershipSummaryDto {
  membershipId: string;
  institutionId: string;
  institutionName: string;
  institutionSlug: string;
  primaryColor: string;
  branchId: string | null;
  branchName: string | null;
  roleCode: RoleCode;
  status: "active" | "invited" | "suspended";
}

export interface AuthMeDto {
  user: {
    id: string;
    email: string;
    name: string;
    preferredLocale: Locale;
    twoFactorEnabled: boolean;
    isDemoAccount: boolean;
  };
  activeInstitution: {
    id: string;
    name: string;
    slug: string;
    institutionType: InstitutionType;
    primaryColor: string;
    currency: string;
    timezone: string;
    defaultLocale: Locale;
  } | null;
  activeRole: RoleCode | null;
  activeBranchId: string | null;
  permissions: PermissionCode[];
  memberships: MembershipSummaryDto[];
}

export interface DashboardCardDto {
  id: string;
  labelKey: string;
  value: string;
  sublabel?: string;
  tone: "neutral" | "positive" | "warning" | "info";
}

export interface DashboardPayloadDto {
  roleCode: RoleCode;
  institutionName: string;
  branchName: string | null;
  academicYearLabel: string | null;
  timezone: string;
  currency: string;
  cards: DashboardCardDto[];
  quickActions: Array<{
    id: string;
    labelKey: string;
    href: string;
    available: boolean;
    phaseTag?: string;
  }>;
  safetySnapshot: Array<{
    studentId: string;
    studentName: string;
    journeyState: JourneyState;
    lastVerifiedEventAt: string | null;
    verificationMethod: "qr_checkin" | "teacher_verified" | "guardian_manual" | "none";
    locationFreshnessNote: string;
  }>;
  recentAudit: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
  }>;
}

export interface ApiErrorDto {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

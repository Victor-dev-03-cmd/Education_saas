import { and, count, desc, eq, ilike, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getEnv } from "@education-os/config";
import {
  PLATFORM_PRICING_LKR,
  ROLE_CODES,
  type CreateStudentInput,
  type PublicRegisterInstitutionInput,
  type PublicRoleSignupInput,
  type RoleCode,
  type SubmitSubscriptionPaymentInput,
} from "@education-os/contracts";
import {
  academicYears,
  accounts,
  auditLogs,
  authAccounts,
  branches,
  eventOutbox,
  guardians,
  institutions,
  memberships,
  roles,
  studentGuardians,
  students,
  subscriptionPayments,
  subscriptions,
  teachers,
  users,
  withTenantContext,
  type Database,
} from "@education-os/database";
import { DomainError, type ResolvedTenantAccess } from "./index";

function slugifyInstitution(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "academy"}-${suffix}`;
}

function makePrefix(slug: string): string {
  const letters = slug.replace(/[^a-z]/g, "").toUpperCase().slice(0, 3);
  return letters.padEnd(3, "E");
}

async function ensureRoleRow(db: Database, code: RoleCode) {
  const [existing] = await db.select().from(roles).where(eq(roles.code, code));
  if (existing) return existing;
  const [inserted] = await db
    .insert(roles)
    .values({ code, name: code.replace(/_/g, " "), isSystem: true })
    .onConflictDoNothing()
    .returning();
  if (inserted) return inserted;
  const [refetched] = await db.select().from(roles).where(eq(roles.code, code));
  return refetched!;
}

/**
 * Ensures the configured permanent SUPER_ADMIN_EMAIL (laxsan732@gmail.com)
 * ALWAYS holds platform_super_admin role across the Platform HQ & all institutions.
 */
export async function syncPermanentSuperAdmin(db: Database, userId: string): Promise<void> {
  const superEmail = getEnv().SUPER_ADMIN_EMAIL.trim().toLowerCase();
  if (!superEmail) return;

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user || user.email.toLowerCase() !== superEmail) return;

  const superRole = await ensureRoleRow(db, "platform_super_admin");

  // Ensure Platform HQ exists even on a brand-new database
  let [hq] = await db
    .select({ id: institutions.id })
    .from(institutions)
    .where(eq(institutions.slug, "educationos-platform-hq"));
  if (!hq) {
    const [inserted] = await db
      .insert(institutions)
      .values({
        name: "EducationOS Platform Admin",
        slug: "educationos-platform-hq",
        institutionType: "multi_branch_academy",
        primaryColor: "#0071E3",
        currency: "LKR",
        timezone: "Asia/Colombo",
        defaultLocale: "en",
        email: superEmail,
      })
      .onConflictDoNothing()
      .returning({ id: institutions.id });
    hq = inserted;
  }

  const allInsts = await db.select({ id: institutions.id }).from(institutions).limit(50);
  for (const inst of allInsts) {
    await db
      .insert(memberships)
      .values({
        userId: user.id,
        institutionId: inst.id,
        branchId: null,
        roleId: superRole.id,
        status: "active",
      })
      .onConflictDoNothing();
  }

  if (!user.activeInstitutionId && hq) {
    await db
      .update(users)
      .set({ activeInstitutionId: hq.id, updatedAt: new Date() })
      .where(eq(users.id, user.id));
  }
}

/**
 * Self-service account creation for Teacher or Parent / Guardian.
 * NEVER accepts platform_super_admin / admin role selection from public signup;
 * permanent SUPER_ADMIN_EMAIL is automatically elevated server-side only.
 */
export async function publicSignupTeacherOrParent(
  db: Database,
  input: PublicRoleSignupInput,
  ipAddress?: string | null,
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail));
  if (existing) {
    throw new DomainError(
      "EMAIL_ALREADY_REGISTERED",
      "An account with this email already exists. Please sign in instead.",
      409,
    );
  }

  const isSuperEmail =
    getEnv().SUPER_ADMIN_EMAIL.trim().toLowerCase() === normalizedEmail &&
    getEnv().SUPER_ADMIN_EMAIL.trim().length > 0;

  let targetInstitutionId: string | null = null;
  let linkedStudentId: string | null = null;

  if (input.role === "parent_guardian") {
    if (!input.studentIdCode?.trim()) {
      throw new DomainError(
        "STUDENT_ID_REQUIRED",
        "Enter your child's Student ID (provided by their Education Centre) to create a Parent account.",
        400,
      );
    }
    const studentMatch = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.is_platform_admin', 'true', true)`);
      const [row] = await tx
        .select({ id: students.id, institutionId: students.institutionId })
        .from(students)
        .where(ilike(students.studentLoginCode, input.studentIdCode!.trim().toUpperCase()))
        .limit(1);
      return row ?? null;
    });

    if (!studentMatch) {
      throw new DomainError(
        "STUDENT_NOT_FOUND",
        "No student found with that Student ID. Please verify the ID with your Education Centre.",
        404,
      );
    }
    targetInstitutionId = studentMatch.institutionId;
    linkedStudentId = studentMatch.id;
  } else {
    // Teacher signup: look up institution by slug/code (or Platform HQ if SUPER_ADMIN_EMAIL)
    if (isSuperEmail) {
      const [hq] = await db
        .select({ id: institutions.id })
        .from(institutions)
        .where(eq(institutions.slug, "educationos-platform-hq"));
      targetInstitutionId = hq?.id ?? null;
    }
    if (!targetInstitutionId) {
      if (!input.institutionSlug?.trim()) {
        throw new DomainError(
          "INSTITUTION_CODE_REQUIRED",
          "Enter your Education Centre slug/code to register as a Teacher.",
          400,
        );
      }
      const [inst] = await db
        .select({ id: institutions.id })
        .from(institutions)
        .where(ilike(institutions.slug, input.institutionSlug.trim().toLowerCase()))
        .limit(1);
      if (!inst) {
        throw new DomainError(
          "INSTITUTION_NOT_FOUND",
          "Education Centre not found. Check the Centre code/slug with your administrator.",
          404,
        );
      }
      targetInstitutionId = inst.id;
    }
  }

  const targetRole = await ensureRoleRow(db, isSuperEmail ? "platform_super_admin" : input.role);
  const hashedPassword = await hashPassword(input.password);
  const userId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_institution_id', ${targetInstitutionId!}, true),
                 set_config('app.current_user_id', ${userId}, true),
                 set_config('app.is_platform_admin', 'false', true)`,
    );

    await tx.insert(users).values({
      id: userId,
      name: input.fullName,
      email: normalizedEmail,
      emailVerified: true,
      phone: input.phone,
      preferredLocale: "en",
      activeInstitutionId: targetInstitutionId,
      isDemoAccount: false,
      lastReauthAt: new Date(),
    });

    await tx.insert(authAccounts).values({
      id: `acc-${userId}`,
      accountId: userId,
      providerId: "credential",
      userId,
      password: hashedPassword,
    });

    await tx.insert(memberships).values({
      userId,
      institutionId: targetInstitutionId!,
      branchId: null,
      roleId: targetRole.id,
      status: "active",
    });

    if (!isSuperEmail && input.role === "teacher") {
      await tx.insert(teachers).values({
        institutionId: targetInstitutionId!,
        userId,
        employeeCode: `TCH-${Date.now().toString().slice(-5)}`,
        fullName: input.fullName,
      });
    }

    if (!isSuperEmail && input.role === "parent_guardian" && linkedStudentId) {
      const [g] = await tx
        .insert(guardians)
        .values({
          institutionId: targetInstitutionId!,
          userId,
          fullName: input.fullName,
          phone: input.phone,
          email: normalizedEmail,
          verificationStatus: "pending",
        })
        .returning({ id: guardians.id });

      if (g) {
        await tx
          .insert(studentGuardians)
          .values({
            institutionId: targetInstitutionId!,
            studentId: linkedStudentId,
            guardianId: g.id,
            relationship: "parent",
            isPrimary: false,
            isVerified: false, // Institution verifies guardian before GPS location access is granted
          })
          .onConflictDoNothing();
      }
    }

    await tx.insert(auditLogs).values({
      institutionId: targetInstitutionId,
      actorUserId: userId,
      action: `user.signup_${input.role}`,
      entityType: "user",
      entityId: userId,
      metadataJson: { role: isSuperEmail ? "platform_super_admin" : input.role },
      ipAddress: ipAddress ?? null,
    });
  });

  if (isSuperEmail) {
    await syncPermanentSuperAdmin(db, userId);
  }

  return { userId, role: isSuperEmail ? "platform_super_admin" : input.role };
}

/**
 * FREE public Education Centre registration:
 * - Creates owner user + Better Auth credential account
 * - Creates Institution, Main Branch, Current Academic Year, LKR Chart of Accounts
 * - Creates Monthly Platform Subscription (LKR 3,000/month — free to register, billed monthly)
 * - Grants institution_owner membership (and platform_super_admin if email matches SUPER_ADMIN_EMAIL)
 */
export async function publicRegisterInstitutionWithOwner(
  db: Database,
  input: PublicRegisterInstitutionInput,
  ipAddress?: string | null,
) {
  const normalizedEmail = input.ownerEmail.trim().toLowerCase();
  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail));

  if (existingUser) {
    throw new DomainError(
      "EMAIL_ALREADY_REGISTERED",
      "An account with this email already exists. Please sign in instead.",
      409,
    );
  }

  for (const code of ROLE_CODES) {
    await ensureRoleRow(db, code);
  }
  const ownerRole = await ensureRoleRow(db, "institution_owner");
  const superRole = await ensureRoleRow(db, "platform_super_admin");
  const isSuperEmail =
    getEnv().SUPER_ADMIN_EMAIL.trim().toLowerCase() === normalizedEmail &&
    getEnv().SUPER_ADMIN_EMAIL.trim().length > 0;

  const hashedPassword = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  const slug = slugifyInstitution(input.institutionName);

  const created = await db.transaction(async (tx) => {
    const [inst] = await tx
      .insert(institutions)
      .values({
        name: input.institutionName,
        slug,
        institutionType: input.institutionType,
        primaryColor: input.primaryColor,
        currency: "LKR",
        timezone: "Asia/Colombo",
        defaultLocale: input.defaultLocale,
        phone: input.ownerPhone,
        email: normalizedEmail,
        address: input.address ?? input.city,
      })
      .returning();

    if (!inst) throw new DomainError("CREATE_FAILED", "Failed to create institution", 500);

    await tx.execute(
      sql`SELECT set_config('app.current_institution_id', ${inst.id}, true),
                 set_config('app.current_user_id', ${userId}, true),
                 set_config('app.is_platform_admin', 'false', true)`,
    );

    const [user] = await tx
      .insert(users)
      .values({
        id: userId,
        name: input.ownerName,
        email: normalizedEmail,
        emailVerified: true,
        phone: input.ownerPhone,
        preferredLocale: input.defaultLocale,
        activeInstitutionId: inst.id,
        isDemoAccount: false,
        lastReauthAt: new Date(),
      })
      .returning();

    await tx.insert(authAccounts).values({
      id: `acc-${userId}`,
      accountId: userId,
      providerId: "credential",
      userId,
      password: hashedPassword,
    });

    const [branch] = await tx
      .insert(branches)
      .values({
        institutionId: inst.id,
        name: `${input.city} Main Branch`,
        code: "MAIN",
        city: input.city,
        address: input.address ?? null,
        phone: input.ownerPhone,
      })
      .returning();

    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const [subscription] = await tx
      .insert(subscriptions)
      .values({
        institutionId: inst.id,
        planCode: "institution_standard_lk",
        status: "active",
        monthlyFeeMinor: PLATFORM_PRICING_LKR.INSTITUTION_MONTHLY_MINOR,
        billingStatus: "pending_payment",
        maxStudents: 5000,
        maxBranches: 10,
        currentPeriodEnd: periodEnd,
      })
      .returning();

    const year = new Date().getUTCFullYear();
    await tx.insert(academicYears).values({
      institutionId: inst.id,
      name: `${year} Academic Year`,
      startsOn: `${year}-01-01`,
      endsOn: `${year}-12-31`,
      isCurrent: true,
    });

    await tx.insert(accounts).values([
      { institutionId: inst.id, code: "1000", name: "Cash on Hand (LKR)", accountType: "asset", isSystem: true },
      { institutionId: inst.id, code: "1100", name: "Bank Account (LKR)", accountType: "asset", isSystem: true },
      { institutionId: inst.id, code: "4000", name: "Tuition & Admission Fees Income", accountType: "income", isSystem: true },
      { institutionId: inst.id, code: "5000", name: "Staff Payroll Expense", accountType: "expense", isSystem: true },
    ]);

    await tx.insert(memberships).values({
      userId,
      institutionId: inst.id,
      branchId: branch?.id ?? null,
      roleId: isSuperEmail ? superRole.id : ownerRole.id,
      status: "active",
    });

    await tx.insert(eventOutbox).values({
      institutionId: inst.id,
      eventType: "institution.self_registered",
      aggregateType: "institution",
      aggregateId: inst.id,
      payloadJson: { institutionId: inst.id, slug: inst.slug, monthlyFeeMinor: 300000 },
    });

    await tx.insert(auditLogs).values({
      institutionId: inst.id,
      actorUserId: userId,
      action: "institution.registered_free",
      entityType: "institution",
      entityId: inst.id,
      metadataJson: { slug: inst.slug, city: input.city },
      ipAddress: ipAddress ?? null,
    });

    return { user: user!, institution: inst, branch: branch!, subscription: subscription! };
  });

  if (isSuperEmail) {
    await syncPermanentSuperAdmin(db, created.user.id);
  }

  return created;
}

/**
 * List students for the active institution (server-side paginated, RLS-enforced).
 */
export async function listInstitutionStudents(
  db: Database,
  access: ResolvedTenantAccess,
  page: number,
  pageSize: number,
) {
  return withTenantContext(
    access,
    async (tx) => {
      const items = await tx
        .select({
          id: students.id,
          admissionNumber: students.admissionNumber,
          studentLoginCode: students.studentLoginCode,
          opaqueQrToken: students.opaqueQrToken,
          fullName: students.fullName,
          gradeLevel: students.gradeLevel,
          guardianName: students.guardianName,
          guardianPhone: students.guardianPhone,
          status: students.status,
          portalAccessStatus: students.portalAccessStatus,
          portalMonthlyFeeMinor: students.portalMonthlyFeeMinor,
          portalAccessExpiresAt: students.portalAccessExpiresAt,
          createdAt: students.createdAt,
        })
        .from(students)
        .where(eq(students.institutionId, access.institutionId))
        .orderBy(desc(students.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      const [totalRow] = await tx
        .select({ total: count() })
        .from(students)
        .where(eq(students.institutionId, access.institutionId));

      return {
        items,
        pagination: {
          page,
          pageSize,
          total: totalRow?.total ?? 0,
        },
      };
    },
    db,
  );
}

/**
 * FREE student creation by Education Centre:
 * - No cost to the institution to add students.
 * - Generates unique Student ID (`student_login_code`), opaque QR token, and student login credentials.
 * - Student portal access starts as `inactive` until the student's LKR 500/month portal fee is activated.
 */
export async function createInstitutionStudentFree(
  db: Database,
  access: ResolvedTenantAccess,
  input: CreateStudentInput,
  ipAddress?: string | null,
) {
  const [inst] = await db
    .select()
    .from(institutions)
    .where(eq(institutions.id, access.institutionId));
  if (!inst) throw new DomainError("NOT_FOUND", "Institution not found", 404);

  const studentRole = await ensureRoleRow(db, "student");
  const hashedPassword = await hashPassword(input.studentPassword);

  return withTenantContext(
    access,
    async (tx) => {
      // Pick provided branchId or first branch in active institution
      let branchId = input.branchId ?? access.branchId;
      if (!branchId) {
        const [firstBranch] = await tx
          .select({ id: branches.id })
          .from(branches)
          .where(eq(branches.institutionId, access.institutionId))
          .limit(1);
        branchId = firstBranch?.id ?? null;
      }
      if (!branchId) {
        throw new DomainError("BRANCH_REQUIRED", "Create at least one branch before adding students", 400);
      }

      const [studentTotal] = await tx
        .select({ total: count() })
        .from(students)
        .where(eq(students.institutionId, access.institutionId));

      const seq = String((studentTotal?.total ?? 0) + 1).padStart(4, "0");
      const instTag = inst.id.replace(/-/g, "").slice(0, 4).toUpperCase();
      const studentCode = `${makePrefix(inst.slug)}-${instTag}-${seq}`;
      const opaqueQrToken = `qr_${crypto.randomUUID().replace(/-/g, "")}`;
      const studentUserId = crypto.randomUUID();
      const internalEmail = `${studentCode.toLowerCase()}@student.educationos.local`;

      await tx.insert(users).values({
        id: studentUserId,
        name: input.fullName,
        email: internalEmail,
        emailVerified: true,
        phone: input.guardianPhone,
        preferredLocale: inst.defaultLocale,
        activeInstitutionId: access.institutionId,
        isDemoAccount: false,
      });

      await tx.insert(authAccounts).values({
        id: `acc-${studentUserId}`,
        accountId: studentUserId,
        providerId: "credential",
        userId: studentUserId,
        password: hashedPassword,
      });

      await tx.insert(memberships).values({
        userId: studentUserId,
        institutionId: access.institutionId,
        branchId,
        roleId: studentRole.id,
        status: "active",
      });

      const [created] = await tx
        .insert(students)
        .values({
          institutionId: access.institutionId,
          branchId,
          userId: studentUserId,
          admissionNumber: studentCode,
          studentLoginCode: studentCode,
          opaqueQrToken,
          fullName: input.fullName,
          gradeLevel: input.gradeLevel ?? null,
          guardianName: input.guardianName,
          guardianPhone: input.guardianPhone,
          dateOfBirth: input.dateOfBirth || null,
          status: "active",
          portalAccessStatus: "inactive",
          portalMonthlyFeeMinor: PLATFORM_PRICING_LKR.STUDENT_PORTAL_MONTHLY_MINOR,
          emergencyContactJson: { name: input.guardianName, phone: input.guardianPhone },
        })
        .returning();

      await tx.insert(auditLogs).values({
        institutionId: access.institutionId,
        actorUserId: access.userId,
        action: "student.created_free",
        entityType: "student",
        entityId: created!.id,
        metadataJson: { studentLoginCode: studentCode },
        ipAddress: ipAddress ?? null,
      });

      return {
        student: created!,
        credentials: {
          studentId: studentCode,
          initialPassword: input.studentPassword,
          portalMonthlyFeeLkr: 500,
        },
      };
    },
    db,
  );
}

/**
 * Resolves a Student ID (e.g. SSA-2026-0001) to the linked user's credential email for Better Auth login.
 */
export async function resolveStudentByLoginCode(db: Database, studentIdCode: string) {
  const cleaned = studentIdCode.trim().toUpperCase();
  const rows = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.is_platform_admin', 'true', true)`);
    return tx
      .select({
        studentId: students.id,
        studentLoginCode: students.studentLoginCode,
        fullName: students.fullName,
        userId: students.userId,
        userEmail: users.email,
        portalAccessStatus: students.portalAccessStatus,
        portalAccessExpiresAt: students.portalAccessExpiresAt,
      })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .where(ilike(students.studentLoginCode, cleaned))
      .limit(1);
  });

  return rows[0] ?? null;
}

/**
 * Billing summary for active institution:
 * - Institution Monthly Plan: LKR 3,000 / month
 * - Student Portal Access: LKR 500 / month per student (free student creation)
 */
export async function getSubscriptionBillingSummary(db: Database, access: ResolvedTenantAccess) {
  return withTenantContext(
    access,
    async (tx) => {
      const [sub] = await tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.institutionId, access.institutionId))
        .limit(1);

      const studentRows = await tx
        .select({
          id: students.id,
          fullName: students.fullName,
          studentLoginCode: students.studentLoginCode,
          portalAccessStatus: students.portalAccessStatus,
          portalMonthlyFeeMinor: students.portalMonthlyFeeMinor,
          portalAccessExpiresAt: students.portalAccessExpiresAt,
        })
        .from(students)
        .where(eq(students.institutionId, access.institutionId))
        .orderBy(desc(students.createdAt))
        .limit(50);

      const paymentRows = await tx
        .select()
        .from(subscriptionPayments)
        .where(eq(subscriptionPayments.institutionId, access.institutionId))
        .orderBy(desc(subscriptionPayments.createdAt))
        .limit(30);

      const activeStudentCount = studentRows.filter((s) => s.portalAccessStatus === "active").length;

      return {
        pricing: {
          institutionRegistrationLkr: 0,
          studentCreationLkr: 0,
          institutionMonthlyLkr: 3000,
          studentPortalMonthlyLkr: 500,
          currency: "LKR",
        },
        subscription: sub ?? null,
        stats: {
          totalStudents: studentRows.length,
          activePortalStudents: activeStudentCount,
          inactivePortalStudents: studentRows.length - activeStudentCount,
        },
        students: studentRows,
        payments: paymentRows,
      };
    },
    db,
  );
}

/**
 * Records either:
 * - Institution Monthly Platform Fee (LKR 3,000 / month)
 * - Student Portal Access Monthly Fee (LKR 500 / month for a specific student)
 */
export async function submitSubscriptionPayment(
  db: Database,
  access: ResolvedTenantAccess,
  input: SubmitSubscriptionPaymentInput,
  ipAddress?: string | null,
) {
  const isInstitutionFee = input.paymentCategory === "institution_monthly";
  const amountMinor = isInstitutionFee
    ? PLATFORM_PRICING_LKR.INSTITUTION_MONTHLY_MINOR
    : PLATFORM_PRICING_LKR.STUDENT_PORTAL_MONTHLY_MINOR;

  if (!isInstitutionFee && !input.studentId) {
    throw new DomainError(
      "STUDENT_REQUIRED",
      "A studentId is required when paying the LKR 500 monthly student portal access fee.",
      400,
    );
  }

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  return withTenantContext(
    access,
    async (tx) => {
      if (!isInstitutionFee && input.studentId) {
        const [studentRow] = await tx
          .select({ id: students.id })
          .from(students)
          .where(and(eq(students.id, input.studentId), eq(students.institutionId, access.institutionId)));
        if (!studentRow) {
          throw new DomainError("STUDENT_NOT_FOUND", "Student not found in active institution", 404);
        }

        await tx
          .update(students)
          .set({
            portalAccessStatus: "active",
            portalAccessExpiresAt: nextMonth,
            updatedAt: now,
          })
          .where(eq(students.id, input.studentId));
      }

      if (isInstitutionFee) {
        await tx
          .update(subscriptions)
          .set({
            billingStatus: "active",
            status: "active",
            lastPaymentReference: input.referenceNumber,
            lastPaidAt: now,
            currentPeriodStart: now,
            currentPeriodEnd: nextMonth,
            updatedAt: now,
          })
          .where(eq(subscriptions.institutionId, access.institutionId));
      }

      const [payment] = await tx
        .insert(subscriptionPayments)
        .values({
          institutionId: access.institutionId,
          studentId: input.studentId ?? null,
          paymentCategory: input.paymentCategory,
          amountMinor,
          currency: "LKR",
          method: input.method,
          referenceNumber: input.referenceNumber,
          status: "verified",
          submittedByUserId: access.userId,
          verifiedByUserId: access.userId,
          periodStart: now,
          periodEnd: nextMonth,
          notes: input.notes ?? null,
        })
        .returning();

      await tx.insert(auditLogs).values({
        institutionId: access.institutionId,
        actorUserId: access.userId,
        action: isInstitutionFee
          ? "billing.institution_monthly_paid"
          : "billing.student_portal_activated",
        entityType: "subscription_payment",
        entityId: payment!.id,
        metadataJson: {
          amountMinor,
          referenceNumber: input.referenceNumber,
          studentId: input.studentId ?? null,
        },
        ipAddress: ipAddress ?? null,
      });

      return payment!;
    },
    db,
  );
}

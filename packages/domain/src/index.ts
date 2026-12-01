import { and, count, desc, eq, sql } from "drizzle-orm";
import type {
  AuthMeDto,
  CreateBranchInput,
  CreateInstitutionInput,
  CreateMembershipInput,
  DashboardPayloadDto,
  InstitutionType,
  JourneyState,
  Locale,
  MembershipSummaryDto,
  RoleCode,
  UpdateInstitutionInput,
} from "@education-os/contracts";
import {
  academicYears,
  accounts,
  admissions,
  auditLogs,
  branches,
  eventOutbox,
  guardians,
  institutions,
  journeySessions,
  locationAccessLogs,
  locationSamples,
  memberships,
  payments,
  roles,
  studentGuardians,
  students,
  subscriptions,
  users,
  withTenantContext,
  type Database,
} from "@education-os/database";
import {
  evaluateStudentLocationAccess,
  getPermissionsForRole,
  recordAuditLog,
} from "@education-os/security";

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
  }
}

export interface ResolvedTenantAccess {
  userId: string;
  institutionId: string;
  branchId: string | null;
  roleCode: RoleCode;
  isPlatformAdmin: boolean;
}

export async function getUserMemberships(
  db: Database,
  userId: string,
): Promise<MembershipSummaryDto[]> {
  const rows = await db
    .select({
      membershipId: memberships.id,
      institutionId: memberships.institutionId,
      institutionName: institutions.name,
      institutionSlug: institutions.slug,
      primaryColor: institutions.primaryColor,
      branchId: memberships.branchId,
      roleCode: roles.code,
      status: memberships.status,
    })
    .from(memberships)
    .innerJoin(institutions, eq(memberships.institutionId, institutions.id))
    .innerJoin(roles, eq(memberships.roleId, roles.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, "active")));

  const result: MembershipSummaryDto[] = [];
  for (const row of rows) {
    let branchName: string | null = null;
    if (row.branchId) {
      const [b] = await withTenantContext(
        {
          institutionId: row.institutionId,
          userId,
          isPlatformAdmin: row.roleCode === "platform_super_admin",
        },
        (tx) => tx.select({ name: branches.name }).from(branches).where(eq(branches.id, row.branchId!)),
        db,
      );
      branchName = b?.name ?? null;
    }
    result.push({
      membershipId: row.membershipId,
      institutionId: row.institutionId,
      institutionName: row.institutionName,
      institutionSlug: row.institutionSlug,
      primaryColor: row.primaryColor,
      branchId: row.branchId,
      branchName,
      roleCode: row.roleCode as RoleCode,
      status: row.status as "active" | "invited" | "suspended",
    });
  }
  return result;
}

export async function resolveAuthMe(db: Database, userId: string): Promise<AuthMeDto> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) {
    throw new DomainError("USER_NOT_FOUND", "Authenticated user record was not found", 401);
  }

  const userMemberships = await getUserMemberships(db, userId);
  const activeMembership =
    userMemberships.find((m) => m.institutionId === user.activeInstitutionId) ??
    userMemberships[0] ??
    null;

  let activeInstitution: AuthMeDto["activeInstitution"] = null;
  if (activeMembership) {
    const [inst] = await db
      .select()
      .from(institutions)
      .where(eq(institutions.id, activeMembership.institutionId));
    if (inst) {
      activeInstitution = {
        id: inst.id,
        name: inst.name,
        slug: inst.slug,
        institutionType: inst.institutionType as InstitutionType,
        primaryColor: inst.primaryColor,
        currency: inst.currency,
        timezone: inst.timezone,
        defaultLocale: inst.defaultLocale as Locale,
      };
    }
  }

  const activeRole = activeMembership?.roleCode ?? null;
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      preferredLocale: (user.preferredLocale as Locale) ?? "en",
      twoFactorEnabled: user.twoFactorEnabled,
      isDemoAccount: user.isDemoAccount,
    },
    activeInstitution,
    activeRole,
    activeBranchId: activeMembership?.branchId ?? null,
    permissions: activeRole ? getPermissionsForRole(activeRole) : [],
    memberships: userMemberships,
  };
}

/**
 * Resolves and VERIFIES tenant membership on the server.
 * Never trusts client-provided institution IDs without verifying a matching active membership.
 */
export async function verifyTenantAccess(
  db: Database,
  userId: string,
  requestedInstitutionId?: string | null,
): Promise<ResolvedTenantAccess> {
  const [user] = await db
    .select({ id: users.id, activeInstitutionId: users.activeInstitutionId })
    .from(users)
    .where(eq(users.id, userId));

  if (!user) {
    throw new DomainError("UNAUTHORIZED", "User not found", 401);
  }

  const userMemberships = await db
    .select({
      institutionId: memberships.institutionId,
      branchId: memberships.branchId,
      roleCode: roles.code,
    })
    .from(memberships)
    .innerJoin(roles, eq(memberships.roleId, roles.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, "active")));

  if (userMemberships.length === 0) {
    throw new DomainError("NO_INSTITUTION_MEMBERSHIP", "User has no active institution membership", 403);
  }

  const targetId = requestedInstitutionId ?? user.activeInstitutionId ?? userMemberships[0]!.institutionId;
  const matched = userMemberships.find((m) => m.institutionId === targetId);

  if (!matched) {
    throw new DomainError(
      "TENANT_ACCESS_DENIED",
      "Access denied: user does not hold an active membership in the requested institution",
      403,
    );
  }

  return {
    userId,
    institutionId: matched.institutionId,
    branchId: matched.branchId,
    roleCode: matched.roleCode as RoleCode,
    isPlatformAdmin: matched.roleCode === "platform_super_admin",
  };
}

export async function switchActiveInstitution(
  db: Database,
  userId: string,
  institutionId: string,
): Promise<AuthMeDto> {
  // Server-side verification first!
  await verifyTenantAccess(db, userId, institutionId);

  await db
    .update(users)
    .set({ activeInstitutionId: institutionId, updatedAt: new Date() })
    .where(eq(users.id, userId));

  await recordAuditLog(db, {
    institutionId,
    actorUserId: userId,
    action: "tenant.switched",
    entityType: "institution",
    entityId: institutionId,
  });

  return resolveAuthMe(db, userId);
}

export async function registerInstitution(
  db: Database,
  actorUserId: string,
  input: CreateInstitutionInput,
  ipAddress?: string | null,
) {
  const [ownerRole] = await db.select().from(roles).where(eq(roles.code, "institution_owner"));
  if (!ownerRole) {
    throw new DomainError("ROLE_MISSING", "System role institution_owner is not seeded", 500);
  }

  const [existing] = await db
    .select({ id: institutions.id })
    .from(institutions)
    .where(eq(institutions.slug, input.slug));
  if (existing) {
    throw new DomainError("SLUG_CONFLICT", "An institution with this slug already exists", 409);
  }

  const created = await db.transaction(async (tx) => {
    const [inst] = await tx
      .insert(institutions)
      .values({
        name: input.name,
        slug: input.slug,
        institutionType: input.institutionType,
        primaryColor: input.primaryColor,
        currency: "LKR",
        timezone: "Asia/Colombo",
        defaultLocale: input.defaultLocale,
        phone: input.phone ?? null,
        email: input.email ?? null,
      })
      .returning();

    if (!inst) throw new DomainError("CREATE_FAILED", "Failed to create institution", 500);

    await tx.execute(
      sql`SELECT set_config('app.current_institution_id', ${inst.id}, true),
                 set_config('app.current_user_id', ${actorUserId}, true),
                 set_config('app.is_platform_admin', 'false', true)`,
    );

    const [branch] = await tx
      .insert(branches)
      .values({
        institutionId: inst.id,
        name: input.defaultBranchName,
        code: "MAIN",
        city: input.defaultBranchCity,
      })
      .returning();

    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await tx.insert(subscriptions).values({
      institutionId: inst.id,
      planCode: "starter_lk",
      status: "trialing",
      maxStudents: 250,
      maxBranches: 3,
      currentPeriodEnd: periodEnd,
    });

    await tx.insert(academicYears).values({
      institutionId: inst.id,
      name: `${new Date().getUTCFullYear()} Academic Year`,
      startsOn: `${new Date().getUTCFullYear()}-01-01`,
      endsOn: `${new Date().getUTCFullYear()}-12-31`,
      isCurrent: true,
    });

    // Seed baseline double-entry Chart of Accounts
    await tx.insert(accounts).values([
      { institutionId: inst.id, code: "1000", name: "Cash on Hand (LKR)", accountType: "asset", isSystem: true },
      { institutionId: inst.id, code: "1100", name: "Bank Account (LKR)", accountType: "asset", isSystem: true },
      { institutionId: inst.id, code: "1200", name: "Tuition Accounts Receivable", accountType: "asset", isSystem: true },
      { institutionId: inst.id, code: "4000", name: "Tuition & Admission Fees Income", accountType: "income", isSystem: true },
      { institutionId: inst.id, code: "5000", name: "Teacher & Staff Payroll Expense", accountType: "expense", isSystem: true },
    ]);

    await tx.insert(memberships).values({
      userId: actorUserId,
      institutionId: inst.id,
      branchId: branch?.id ?? null,
      roleId: ownerRole.id,
      status: "active",
    });

    await tx
      .update(users)
      .set({ activeInstitutionId: inst.id, updatedAt: new Date() })
      .where(eq(users.id, actorUserId));

    await tx.insert(eventOutbox).values({
      institutionId: inst.id,
      eventType: "institution.registered",
      aggregateType: "institution",
      aggregateId: inst.id,
      payloadJson: { institutionId: inst.id, slug: inst.slug, name: inst.name },
    });

    await tx.insert(auditLogs).values({
      institutionId: inst.id,
      actorUserId,
      action: "institution.created",
      entityType: "institution",
      entityId: inst.id,
      metadataJson: { slug: inst.slug },
      ipAddress: ipAddress ?? null,
    });

    return { institution: inst, defaultBranch: branch };
  });

  return created;
}

export async function getCurrentInstitution(db: Database, access: ResolvedTenantAccess) {
  const [inst] = await db
    .select()
    .from(institutions)
    .where(eq(institutions.id, access.institutionId));
  if (!inst) throw new DomainError("NOT_FOUND", "Institution not found", 404);

  const [sub] = await withTenantContext(
    access,
    (tx) =>
      tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.institutionId, access.institutionId))
        .limit(1),
    db,
  );

  return { institution: inst, subscription: sub ?? null };
}

export async function updateCurrentInstitution(
  db: Database,
  access: ResolvedTenantAccess,
  input: UpdateInstitutionInput,
  ipAddress?: string | null,
) {
  const [updated] = await db
    .update(institutions)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.institutionType !== undefined ? { institutionType: input.institutionType } : {}),
      ...(input.primaryColor !== undefined ? { primaryColor: input.primaryColor } : {}),
      ...(input.defaultLocale !== undefined ? { defaultLocale: input.defaultLocale } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      updatedAt: new Date(),
    })
    .where(eq(institutions.id, access.institutionId))
    .returning();

  if (!updated) throw new DomainError("NOT_FOUND", "Institution not found", 404);

  await recordAuditLog(db, {
    institutionId: access.institutionId,
    actorUserId: access.userId,
    action: "institution.updated",
    entityType: "institution",
    entityId: access.institutionId,
    metadata: { updatedFields: Object.keys(input) },
    ipAddress,
  });

  return updated;
}

export async function listBranches(
  db: Database,
  access: ResolvedTenantAccess,
  page: number,
  pageSize: number,
) {
  return withTenantContext(
    access,
    async (tx) => {
      const items = await tx
        .select()
        .from(branches)
        .where(eq(branches.institutionId, access.institutionId))
        .orderBy(branches.name)
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      const [totalRow] = await tx
        .select({ total: count() })
        .from(branches)
        .where(eq(branches.institutionId, access.institutionId));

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

export async function createBranch(
  db: Database,
  access: ResolvedTenantAccess,
  input: CreateBranchInput,
  ipAddress?: string | null,
) {
  return withTenantContext(
    access,
    async (tx) => {
      const [existing] = await tx
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.institutionId, access.institutionId), eq(branches.code, input.code)));

      if (existing) {
        throw new DomainError("BRANCH_CODE_EXISTS", "Branch code already exists in this institution", 409);
      }

      const [created] = await tx
        .insert(branches)
        .values({
          institutionId: access.institutionId,
          name: input.name,
          code: input.code,
          city: input.city,
          address: input.address ?? null,
          phone: input.phone ?? null,
        })
        .returning();

      await tx.insert(auditLogs).values({
        institutionId: access.institutionId,
        actorUserId: access.userId,
        action: "branch.created",
        entityType: "branch",
        entityId: created!.id,
        metadataJson: { code: input.code, city: input.city },
        ipAddress: ipAddress ?? null,
      });

      return created!;
    },
    db,
  );
}

export async function listInstitutionMemberships(db: Database, access: ResolvedTenantAccess) {
  const rows = await db
    .select({
      membershipId: memberships.id,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      roleCode: roles.code,
      roleName: roles.name,
      branchId: memberships.branchId,
      status: memberships.status,
      createdAt: memberships.createdAt,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .innerJoin(roles, eq(memberships.roleId, roles.id))
    .where(eq(memberships.institutionId, access.institutionId))
    .orderBy(desc(memberships.createdAt));

  return rows;
}

export async function assignInstitutionMembership(
  db: Database,
  access: ResolvedTenantAccess,
  input: CreateMembershipInput,
  ipAddress?: string | null,
) {
  const [roleRow] = await db.select().from(roles).where(eq(roles.code, input.roleCode));
  if (!roleRow) {
    throw new DomainError("INVALID_ROLE", `Unknown role: ${input.roleCode}`, 400);
  }

  let [targetUser] = await db.select().from(users).where(eq(users.email, input.email.toLowerCase()));
  if (!targetUser) {
    const newId = crypto.randomUUID();
    const [inserted] = await db
      .insert(users)
      .values({
        id: newId,
        name: input.fullName ?? input.email.split("@")[0] ?? "New Member",
        email: input.email.toLowerCase(),
        emailVerified: false,
        activeInstitutionId: access.institutionId,
      })
      .returning();
    targetUser = inserted!;
  }

  if (input.branchId) {
    const [branchRow] = await withTenantContext(
      access,
      (tx) =>
        tx
          .select({ id: branches.id })
          .from(branches)
          .where(and(eq(branches.id, input.branchId!), eq(branches.institutionId, access.institutionId))),
      db,
    );
    if (!branchRow) {
      throw new DomainError("INVALID_BRANCH", "Branch does not belong to active institution", 400);
    }
  }

  const [created] = await db
    .insert(memberships)
    .values({
      userId: targetUser.id,
      institutionId: access.institutionId,
      branchId: input.branchId ?? null,
      roleId: roleRow.id,
      status: "active",
    })
    .onConflictDoUpdate({
      target: [memberships.userId, memberships.institutionId, memberships.roleId],
      set: { branchId: input.branchId ?? null, status: "active", updatedAt: new Date() },
    })
    .returning();

  await recordAuditLog(db, {
    institutionId: access.institutionId,
    actorUserId: access.userId,
    action: "membership.assigned",
    entityType: "membership",
    entityId: created!.id,
    metadata: { roleCode: input.roleCode, targetEmail: targetUser.email },
    ipAddress,
  });

  return created!;
}

export async function getRoleDashboard(
  db: Database,
  access: ResolvedTenantAccess,
): Promise<DashboardPayloadDto> {
  const [inst] = await db
    .select()
    .from(institutions)
    .where(eq(institutions.id, access.institutionId));
  if (!inst) throw new DomainError("NOT_FOUND", "Institution not found", 404);

  return withTenantContext(
    access,
    async (tx) => {
      const [branchCount] = await tx
        .select({ value: count() })
        .from(branches)
        .where(eq(branches.institutionId, access.institutionId));

      const [studentCount] = await tx
        .select({ value: count() })
        .from(students)
        .where(eq(students.institutionId, access.institutionId));

      const [memberCount] = await db
        .select({ value: count() })
        .from(memberships)
        .where(eq(memberships.institutionId, access.institutionId));

      const [pendingAdmissionCount] = await tx
        .select({ value: count() })
        .from(admissions)
        .where(and(eq(admissions.institutionId, access.institutionId), eq(admissions.status, "submitted")));

      const paymentRows = await tx
        .select({ amountMinor: payments.amountMinor })
        .from(payments)
        .where(eq(payments.institutionId, access.institutionId));
      const collectedMinor = paymentRows.reduce((sum, p) => sum + Number(p.amountMinor), 0);

      const [activeYear] = await tx
        .select({ name: academicYears.name })
        .from(academicYears)
        .where(and(eq(academicYears.institutionId, access.institutionId), eq(academicYears.isCurrent, true)))
        .limit(1);

      let branchName: string | null = null;
      if (access.branchId) {
        const [b] = await tx
          .select({ name: branches.name })
          .from(branches)
          .where(eq(branches.id, access.branchId));
        branchName = b?.name ?? null;
      }

      // Safety snapshot: guardian sees only their verified linked students; staff sees verified journey states (NO GPS coords)
      const safetySnapshot: DashboardPayloadDto["safetySnapshot"] = [];
      if (access.roleCode === "parent_guardian") {
        const linked = await tx
          .select({
            studentId: students.id,
            studentName: students.fullName,
            journeyState: journeySessions.state,
            lastConfirmedAt: journeySessions.lastConfirmedAt,
            lastConfirmedMethod: journeySessions.lastConfirmedMethod,
          })
          .from(guardians)
          .innerJoin(studentGuardians, eq(studentGuardians.guardianId, guardians.id))
          .innerJoin(students, eq(students.id, studentGuardians.studentId))
          .leftJoin(journeySessions, eq(journeySessions.studentId, students.id))
          .where(
            and(
              eq(guardians.institutionId, access.institutionId),
              eq(guardians.userId, access.userId),
              eq(studentGuardians.isVerified, true),
            ),
          )
          .limit(10);

        for (const row of linked) {
          safetySnapshot.push({
            studentId: row.studentId,
            studentName: row.studentName,
            journeyState: (row.journeyState as JourneyState) ?? "scheduled",
            lastVerifiedEventAt: row.lastConfirmedAt ? row.lastConfirmedAt.toISOString() : null,
            verificationMethod:
              (row.lastConfirmedMethod as "qr_checkin" | "teacher_verified" | "guardian_manual" | "none") ?? "none",
            locationFreshnessNote: row.lastConfirmedAt
              ? "Verified arrival event (not continuous background GPS)"
              : "Location unavailable — awaiting verified check-in",
          });
        }
      } else if (access.roleCode !== "platform_super_admin") {
        const recentJourneys = await tx
          .select({
            studentId: students.id,
            studentName: students.fullName,
            journeyState: journeySessions.state,
            lastConfirmedAt: journeySessions.lastConfirmedAt,
            lastConfirmedMethod: journeySessions.lastConfirmedMethod,
          })
          .from(journeySessions)
          .innerJoin(students, eq(students.id, journeySessions.studentId))
          .where(eq(journeySessions.institutionId, access.institutionId))
          .orderBy(desc(journeySessions.updatedAt))
          .limit(5);

        for (const row of recentJourneys) {
          safetySnapshot.push({
            studentId: row.studentId,
            studentName: row.studentName,
            journeyState: row.journeyState as JourneyState,
            lastVerifiedEventAt: row.lastConfirmedAt ? row.lastConfirmedAt.toISOString() : null,
            verificationMethod:
              (row.lastConfirmedMethod as "qr_checkin" | "teacher_verified" | "guardian_manual" | "none") ?? "none",
            locationFreshnessNote: "Check-in status only (private GPS restricted to verified guardians)",
          });
        }
      }

      const recentAuditRows = await db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          entityType: auditLogs.entityType,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(eq(auditLogs.institutionId, access.institutionId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(6);

      const collectedLkr = `LKR ${(collectedMinor / 100).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

      let cards: DashboardPayloadDto["cards"];
      let quickActions: DashboardPayloadDto["quickActions"];

      if (access.roleCode === "parent_guardian") {
        const confirmedCount = safetySnapshot.filter(
          (s) => s.journeyState === "arrival_confirmed" || s.journeyState === "home_arrival_confirmed",
        ).length;
        cards = [
          { id: "linked", labelKey: "card.linkedStudents", value: String(safetySnapshot.length), tone: "info" },
          { id: "safe", labelKey: "card.safetyVerified", value: `${confirmedCount}/${safetySnapshot.length}`, tone: "positive" },
          { id: "fees", labelKey: "card.feesCollected", value: collectedLkr, sublabel: "Demo ledger", tone: "neutral" },
          { id: "branches", labelKey: "card.branches", value: String(branchCount?.value ?? 0), tone: "neutral" },
        ];
        quickActions = [
          { id: "safety", labelKey: "action.checkSafety", href: "/safety", available: true },
          { id: "messages", labelKey: "action.guardianMessages", href: "/messages", available: false, phaseTag: "EDU-08" },
          { id: "fees", labelKey: "action.feesBilling", href: "/finance", available: false, phaseTag: "EDU-06" },
        ];
      } else if (access.roleCode === "platform_super_admin") {
        const [instCount] = await db.select({ value: count() }).from(institutions);
        cards = [
          { id: "insts", labelKey: "card.platformInstitutions", value: String(instCount?.value ?? 0), tone: "info" },
          { id: "branches", labelKey: "card.branches", value: String(branchCount?.value ?? 0), tone: "neutral" },
          { id: "staff", labelKey: "card.staff", value: String(memberCount?.value ?? 0), tone: "neutral" },
          { id: "gps", labelKey: "card.gpsPrivacy", value: "Zero Access", sublabel: "Safeguarding enforced", tone: "warning" },
        ];
        quickActions = [
          { id: "branches", labelKey: "action.manageBranches", href: "/branches", available: true },
          { id: "team", labelKey: "action.manageTeam", href: "/team", available: true },
          { id: "settings", labelKey: "action.institutionSettings", href: "/settings", available: true },
        ];
      } else {
        cards = [
          { id: "students", labelKey: "card.students", value: String(studentCount?.value ?? 0), tone: "info" },
          { id: "branches", labelKey: "card.branches", value: String(branchCount?.value ?? 0), tone: "neutral" },
          { id: "staff", labelKey: "card.staff", value: String(memberCount?.value ?? 0), tone: "neutral" },
          {
            id: "fees",
            labelKey: "card.feesCollected",
            value: collectedLkr,
            sublabel: `${pendingAdmissionCount?.value ?? 0} pending admissions`,
            tone: "positive",
          },
        ];
        quickActions = [
          { id: "branches", labelKey: "action.manageBranches", href: "/branches", available: true },
          { id: "team", labelKey: "action.manageTeam", href: "/team", available: true },
          { id: "settings", labelKey: "action.institutionSettings", href: "/settings", available: true },
          { id: "admissions", labelKey: "action.studentAdmissions", href: "/students", available: false, phaseTag: "EDU-03" },
          { id: "attendance", labelKey: "action.qrAttendance", href: "/attendance", available: false, phaseTag: "EDU-04" },
          { id: "finance", labelKey: "action.feesBilling", href: "/finance", available: false, phaseTag: "EDU-06" },
        ];
      }

      return {
        roleCode: access.roleCode,
        institutionName: inst.name,
        branchName,
        academicYearLabel: activeYear?.name ?? null,
        timezone: inst.timezone,
        currency: inst.currency,
        cards,
        quickActions,
        safetySnapshot,
        recentAudit: recentAuditRows.map((a) => ({
          id: a.id,
          action: a.action,
          entityType: a.entityType,
          createdAt: a.createdAt.toISOString(),
        })),
      };
    },
    db,
  );
}

/**
 * Guarded student location inspection endpoint (EDU-01/02 safeguarding boundary).
 * Logs EVERY attempt to `location_access_logs`, denies platform_super_admin unconditionally,
 * and never fabricates live GPS coordinates.
 */
export async function getGuardedStudentLocation(
  db: Database,
  access: ResolvedTenantAccess,
  studentId: string,
  ipAddress?: string | null,
) {
  const [user] = await db
    .select({ lastReauthAt: users.lastReauthAt })
    .from(users)
    .where(eq(users.id, access.userId));

  let isVerifiedGuardian = false;
  let custodyRestrictionFlag = false;
  let locationAccessRevokedAt: Date | null = null;

  if (access.roleCode === "parent_guardian") {
    const linkRows = await withTenantContext(
      access,
      (tx) =>
        tx
          .select({
            isVerified: studentGuardians.isVerified,
            custodyRestrictionFlag: studentGuardians.custodyRestrictionFlag,
            locationAccessRevokedAt: studentGuardians.locationAccessRevokedAt,
          })
          .from(guardians)
          .innerJoin(studentGuardians, eq(studentGuardians.guardianId, guardians.id))
          .where(
            and(
              eq(guardians.institutionId, access.institutionId),
              eq(guardians.userId, access.userId),
              eq(studentGuardians.studentId, studentId),
            ),
          )
          .limit(1),
      db,
    );
    const link = linkRows[0];
    if (link) {
      isVerifiedGuardian = link.isVerified;
      custodyRestrictionFlag = link.custodyRestrictionFlag;
      locationAccessRevokedAt = link.locationAccessRevokedAt;
    }
  }

  const decision = evaluateStudentLocationAccess({
    actorRoleCode: access.roleCode,
    isVerifiedGuardian,
    custodyRestrictionFlag,
    locationAccessRevokedAt,
    lastReauthAt: user?.lastReauthAt ?? null,
  });

  // Always check student exists in tenant before logging/responding
  const [studentRow] = await withTenantContext(
    access,
    (tx) =>
      tx
        .select({ id: students.id, fullName: students.fullName })
        .from(students)
        .where(and(eq(students.id, studentId), eq(students.institutionId, access.institutionId))),
    db,
  );

  if (!studentRow) {
    throw new DomainError("STUDENT_NOT_FOUND", "Student not found in active institution", 404);
  }

  await db.insert(locationAccessLogs).values({
    institutionId: access.institutionId,
    studentId,
    actorUserId: access.userId,
    actorRoleCode: access.roleCode,
    decision: decision.allowed ? "allowed" : "denied",
    reason: decision.reason,
    ipAddress: ipAddress ?? null,
  });

  if (!decision.allowed) {
    throw new DomainError(
      decision.reason,
      decision.reason === "PLATFORM_ADMIN_GPS_FORBIDDEN"
        ? "Platform administrators do not receive automatic access to private student GPS coordinates."
        : `Location access denied: ${decision.reason}`,
      403,
    );
  }

  const latestSample = await withTenantContext(
    access,
    async (tx) => {
      const [sample] = await tx
        .select()
        .from(locationSamples)
        .where(
          and(
            eq(locationSamples.institutionId, access.institutionId),
            eq(locationSamples.studentId, studentId),
          ),
        )
        .orderBy(desc(locationSamples.observedAt))
        .limit(1);
      return sample ?? null;
    },
    db,
  );

  if (!latestSample) {
    return {
      studentId,
      studentName: studentRow.fullName,
      status: "location_unavailable" as const,
      sample: null,
      disclaimer:
        "No live GPS sample is available. Browser PWAs do not track continuously in the background; confirm safety via institution check-in.",
    };
  }

  return {
    studentId,
    studentName: studentRow.fullName,
    status: "last_known" as const,
    sample: {
      source: latestSample.source,
      latitude: latestSample.latitude,
      longitude: latestSample.longitude,
      accuracyMeters: latestSample.accuracyMeters,
      observedAt: latestSample.observedAt.toISOString(),
    },
    disclaimer:
      "GPS coordinates are an estimate and must not be treated alone as proof of physical safety.",
  };
}

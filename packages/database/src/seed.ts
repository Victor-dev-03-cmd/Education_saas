import { sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import {
  PERMISSION_CODES,
  ROLE_CODES,
  type RoleCode,
} from "@education-os/contracts";
import { ROLE_PERMISSIONS } from "@education-os/security";
import {
  academicYears,
  accounts,
  admissions,
  auditLogs,
  authAccounts,
  branches,
  classes,
  enrollments,
  eventOutbox,
  feeStructures,
  getDb,
  guardians,
  institutions,
  invoices,
  journalEntries,
  journalLines,
  journeyEvents,
  journeySessions,
  memberships,
  payments,
  permissions,
  rolePermissions,
  roles,
  studentGuardians,
  students,
  subjects,
  subscriptions,
  teachers,
  users,
} from "./index";

export const DEMO_PASSWORD = "DemoPass#2026!";

export const SEED_IDS = {
  serendibInstId: "11111111-1111-4111-8111-111111111101",
  horizonInstId: "22222222-2222-4222-8222-222222222202",
  serendibColomboBranchId: "11111111-1111-4111-8111-111111111201",
  serendibKandyBranchId: "11111111-1111-4111-8111-111111111202",
  horizonJaffnaBranchId: "22222222-2222-4222-8222-222222222201",
  studentAaravId: "11111111-1111-4111-8111-111111111501",
  studentMinuliId: "11111111-1111-4111-8111-111111111502",
  studentHorizonId: "22222222-2222-4222-8222-222222222501",
} as const;

const ROLE_DISPLAY_NAMES: Record<RoleCode, string> = {
  platform_super_admin: "Platform Super Admin",
  institution_owner: "Institution Owner",
  branch_admin: "Branch Administrator",
  teacher: "Teacher",
  admission_officer: "Admission Officer",
  accountant: "Accountant",
  parent_guardian: "Parent / Guardian",
  student: "Student",
  transport_coordinator: "Transport Coordinator",
  support_staff: "Support Staff",
};

export async function seedDatabase(connectionString?: string): Promise<void> {
  const db = getDb(
    connectionString ??
      process.env.DATABASE_ADMIN_URL ??
      process.env.DATABASE_URL,
  );

  // 1. Seed system roles & permissions
  const roleIdByCode = new Map<RoleCode, string>();
  for (const code of ROLE_CODES) {
    const [row] = await db
      .insert(roles)
      .values({ code, name: ROLE_DISPLAY_NAMES[code], isSystem: true })
      .onConflictDoUpdate({ target: roles.code, set: { name: ROLE_DISPLAY_NAMES[code] } })
      .returning();
    roleIdByCode.set(code, row!.id);
  }

  const permIdByCode = new Map<string, string>();
  for (const code of PERMISSION_CODES) {
    const [row] = await db
      .insert(permissions)
      .values({ code, description: `Permission ${code}` })
      .onConflictDoUpdate({ target: permissions.code, set: { description: `Permission ${code}` } })
      .returning();
    permIdByCode.set(code, row!.id);
  }

  for (const roleCode of ROLE_CODES) {
    const roleId = roleIdByCode.get(roleCode)!;
    for (const permCode of ROLE_PERMISSIONS[roleCode]) {
      const permissionId = permIdByCode.get(permCode)!;
      await db
        .insert(rolePermissions)
        .values({ roleId, permissionId })
        .onConflictDoNothing();
    }
  }

  // 2. Seed two isolated fictional Sri Lankan institutions
  await db
    .insert(institutions)
    .values([
      {
        id: SEED_IDS.serendibInstId,
        name: "Serendib Scholars Academy (Demo)",
        slug: "serendib-scholars-demo",
        institutionType: "multi_branch_academy",
        primaryColor: "#0071E3",
        currency: "LKR",
        timezone: "Asia/Colombo",
        defaultLocale: "en",
        phone: "+94 11 200 1100",
        email: "office@serendib.demo.lk",
        address: "42 Galle Road, Bambalapitiya, Colombo 04",
        locationRetentionHours: 72,
      },
      {
        id: SEED_IDS.horizonInstId,
        name: "Lanka Horizon Montessori (Demo)",
        slug: "lanka-horizon-demo",
        institutionType: "montessori",
        primaryColor: "#1D4ED8",
        currency: "LKR",
        timezone: "Asia/Colombo",
        defaultLocale: "ta",
        phone: "+94 21 200 2200",
        email: "hello@horizon.demo.lk",
        address: "18 Stanley Road, Jaffna",
        locationRetentionHours: 48,
      },
    ])
    .onConflictDoNothing();

  const hashedPassword = await hashPassword(DEMO_PASSWORD);

  // 3. Seed fictional demo users + Better Auth credential accounts
  const demoUsers = [
    {
      id: "demo-user-superadmin",
      name: "Roshan Fernando (Demo Super Admin)",
      email: "superadmin@educationos.demo.lk",
      preferredLocale: "en",
      activeInstitutionId: SEED_IDS.serendibInstId,
      roleCode: "platform_super_admin" as RoleCode,
      institutionId: SEED_IDS.serendibInstId,
      branchId: null as string | null,
    },
    {
      id: "demo-user-serendib-owner",
      name: "Anushka Perera (Demo Owner)",
      email: "owner@serendib.demo.lk",
      preferredLocale: "en",
      activeInstitutionId: SEED_IDS.serendibInstId,
      roleCode: "institution_owner" as RoleCode,
      institutionId: SEED_IDS.serendibInstId,
      branchId: SEED_IDS.serendibColomboBranchId,
    },
    {
      id: "demo-user-serendib-admin",
      name: "Tharindu Silva (Demo Branch Admin)",
      email: "admin.colombo@serendib.demo.lk",
      preferredLocale: "si",
      activeInstitutionId: SEED_IDS.serendibInstId,
      roleCode: "branch_admin" as RoleCode,
      institutionId: SEED_IDS.serendibInstId,
      branchId: SEED_IDS.serendibColomboBranchId,
    },
    {
      id: "demo-user-serendib-teacher",
      name: "Nimal Jayawardena (Demo Teacher)",
      email: "teacher.nimal@serendib.demo.lk",
      preferredLocale: "si",
      activeInstitutionId: SEED_IDS.serendibInstId,
      roleCode: "teacher" as RoleCode,
      institutionId: SEED_IDS.serendibInstId,
      branchId: SEED_IDS.serendibColomboBranchId,
    },
    {
      id: "demo-user-serendib-parent",
      name: "Kavitha Subramaniam (Demo Parent)",
      email: "parent.kavitha@serendib.demo.lk",
      preferredLocale: "ta",
      activeInstitutionId: SEED_IDS.serendibInstId,
      roleCode: "parent_guardian" as RoleCode,
      institutionId: SEED_IDS.serendibInstId,
      branchId: SEED_IDS.serendibColomboBranchId,
    },
    {
      id: "demo-user-horizon-owner",
      name: "Suresh Selvarajah (Demo Tenant 2 Owner)",
      email: "owner@horizon.demo.lk",
      preferredLocale: "ta",
      activeInstitutionId: SEED_IDS.horizonInstId,
      roleCode: "institution_owner" as RoleCode,
      institutionId: SEED_IDS.horizonInstId,
      branchId: SEED_IDS.horizonJaffnaBranchId,
    },
  ];

  // Seed tenant-scoped records inside transactions with RLS context set
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.is_platform_admin', 'true', true),
                 set_config('app.current_institution_id', ${SEED_IDS.serendibInstId}, true)`,
    );

    // Branches
    await tx
      .insert(branches)
      .values([
        {
          id: SEED_IDS.serendibColomboBranchId,
          institutionId: SEED_IDS.serendibInstId,
          name: "Colombo 04 — Main Campus",
          code: "CMB04",
          city: "Colombo",
          address: "42 Galle Road, Colombo 04",
          phone: "+94 11 200 1101",
        },
        {
          id: SEED_IDS.serendibKandyBranchId,
          institutionId: SEED_IDS.serendibInstId,
          name: "Kandy City Centre Branch",
          code: "KDY01",
          city: "Kandy",
          address: "15 Peradeniya Road, Kandy",
          phone: "+94 81 200 1102",
        },
        {
          id: SEED_IDS.horizonJaffnaBranchId,
          institutionId: SEED_IDS.horizonInstId,
          name: "Jaffna Montessori House",
          code: "JAF01",
          city: "Jaffna",
          address: "18 Stanley Road, Jaffna",
          phone: "+94 21 200 2201",
        },
      ])
      .onConflictDoNothing();

    // Subscriptions
    const oneYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    await tx
      .insert(subscriptions)
      .values([
        {
          id: "11111111-1111-4111-8111-111111111301",
          institutionId: SEED_IDS.serendibInstId,
          planCode: "growth_multi_branch_lk",
          status: "active",
          maxStudents: 1500,
          maxBranches: 10,
          currentPeriodEnd: oneYear,
        },
        {
          id: "22222222-2222-4222-8222-222222222301",
          institutionId: SEED_IDS.horizonInstId,
          planCode: "starter_lk",
          status: "trialing",
          maxStudents: 250,
          maxBranches: 3,
          currentPeriodEnd: oneYear,
        },
      ])
      .onConflictDoNothing();

    // Users & Better Auth credential rows
    for (const u of demoUsers) {
      await tx
        .insert(users)
        .values({
          id: u.id,
          name: u.name,
          email: u.email,
          emailVerified: true,
          preferredLocale: u.preferredLocale,
          activeInstitutionId: u.activeInstitutionId,
          isDemoAccount: true,
          lastReauthAt: new Date(),
        })
        .onConflictDoNothing();

      await tx
        .insert(authAccounts)
        .values({
          id: `acc-${u.id}`,
          accountId: u.id,
          providerId: "credential",
          userId: u.id,
          password: hashedPassword,
        })
        .onConflictDoNothing();

      await tx
        .insert(memberships)
        .values({
          userId: u.id,
          institutionId: u.institutionId,
          branchId: u.branchId,
          roleId: roleIdByCode.get(u.roleCode)!,
          status: "active",
        })
        .onConflictDoNothing();
    }

    // Give demo superadmin an additional membership on Horizon so tenant-switching works smoothly
    await tx
      .insert(memberships)
      .values({
        userId: "demo-user-superadmin",
        institutionId: SEED_IDS.horizonInstId,
        branchId: null,
        roleId: roleIdByCode.get("platform_super_admin")!,
        status: "active",
      })
      .onConflictDoNothing();

    // Academic Years
    const serendibYearId = "11111111-1111-4111-8111-111111111401";
    const horizonYearId = "22222222-2222-4222-8222-222222222401";
    await tx
      .insert(academicYears)
      .values([
        {
          id: serendibYearId,
          institutionId: SEED_IDS.serendibInstId,
          name: "2026 Academic Year",
          startsOn: "2026-01-05",
          endsOn: "2026-12-18",
          isCurrent: true,
        },
        {
          id: horizonYearId,
          institutionId: SEED_IDS.horizonInstId,
          name: "2026 Montessori Term",
          startsOn: "2026-01-05",
          endsOn: "2026-12-18",
          isCurrent: true,
        },
      ])
      .onConflictDoNothing();

    // Subjects & Teachers & Classes
    const mathSubId = "11111111-1111-4111-8111-111111111411";
    const teacherId = "11111111-1111-4111-8111-111111111421";
    const classId = "11111111-1111-4111-8111-111111111431";
    await tx
      .insert(subjects)
      .values({
        id: mathSubId,
        institutionId: SEED_IDS.serendibInstId,
        code: "COMB-MATH",
        name: "Combined Mathematics (A/L)",
        medium: "en",
      })
      .onConflictDoNothing();

    await tx
      .insert(teachers)
      .values({
        id: teacherId,
        institutionId: SEED_IDS.serendibInstId,
        branchId: SEED_IDS.serendibColomboBranchId,
        userId: "demo-user-serendib-teacher",
        employeeCode: "EMP-001",
        fullName: "Nimal Jayawardena",
        publicBioApproved: true,
      })
      .onConflictDoNothing();

    await tx
      .insert(classes)
      .values({
        id: classId,
        institutionId: SEED_IDS.serendibInstId,
        branchId: SEED_IDS.serendibColomboBranchId,
        academicYearId: serendibYearId,
        subjectId: mathSubId,
        teacherId,
        name: "2026 A/L Combined Maths — Batch A",
        gradeLevel: "Grade 12",
        capacity: 45,
      })
      .onConflictDoNothing();

    // Fictional Students across both tenants
    await tx
      .insert(students)
      .values([
        {
          id: SEED_IDS.studentAaravId,
          institutionId: SEED_IDS.serendibInstId,
          branchId: SEED_IDS.serendibColomboBranchId,
          admissionNumber: "SSA-2026-0001",
          opaqueQrToken: "qr_demo_serendib_aarav_01",
          fullName: "Aarav Subramaniam",
          dateOfBirth: "2009-04-12",
          status: "active",
          emergencyContactJson: { name: "Kavitha Subramaniam", relationship: "Mother" },
        },
        {
          id: SEED_IDS.studentMinuliId,
          institutionId: SEED_IDS.serendibInstId,
          branchId: SEED_IDS.serendibKandyBranchId,
          admissionNumber: "SSA-2026-0002",
          opaqueQrToken: "qr_demo_serendib_minuli_02",
          fullName: "Minuli Bandara",
          dateOfBirth: "2010-08-21",
          status: "active",
          emergencyContactJson: { name: "Chaminda Bandara", relationship: "Father" },
        },
        {
          id: SEED_IDS.studentHorizonId,
          institutionId: SEED_IDS.horizonInstId,
          branchId: SEED_IDS.horizonJaffnaBranchId,
          admissionNumber: "LHM-2026-0001",
          opaqueQrToken: "qr_demo_horizon_yashini_01",
          fullName: "Yashini Mahendran",
          dateOfBirth: "2021-02-10",
          status: "active",
          emergencyContactJson: { name: "Priya Mahendran", relationship: "Mother" },
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(enrollments)
      .values({
        institutionId: SEED_IDS.serendibInstId,
        studentId: SEED_IDS.studentAaravId,
        classId,
        academicYearId: serendibYearId,
        status: "active",
      })
      .onConflictDoNothing();

    // Verified Guardian linkage for demo parent Kavitha -> Aarav
    const guardianId = "11111111-1111-4111-8111-111111111601";
    await tx
      .insert(guardians)
      .values({
        id: guardianId,
        institutionId: SEED_IDS.serendibInstId,
        userId: "demo-user-serendib-parent",
        fullName: "Kavitha Subramaniam",
        phone: "+94 77 000 1234",
        email: "parent.kavitha@serendib.demo.lk",
        preferredLocale: "ta",
        verificationStatus: "verified",
        verifiedAt: new Date(),
      })
      .onConflictDoNothing();

    await tx
      .insert(studentGuardians)
      .values({
        institutionId: SEED_IDS.serendibInstId,
        studentId: SEED_IDS.studentAaravId,
        guardianId,
        relationship: "mother",
        isPrimary: true,
        isVerified: true,
        custodyRestrictionFlag: false,
      })
      .onConflictDoNothing();

    // Pending sample admission
    await tx
      .insert(admissions)
      .values({
        id: "11111111-1111-4111-8111-111111111651",
        institutionId: SEED_IDS.serendibInstId,
        branchId: SEED_IDS.serendibColomboBranchId,
        applicantName: "Dinithi Wijesekera",
        channel: "online",
        status: "submitted",
      })
      .onConflictDoNothing();

    // Verified Journey Session (truthful QR arrival — NOT fabricated GPS)
    const journeyId = "11111111-1111-4111-8111-111111111701";
    const confirmedAt = new Date(Date.now() - 25 * 60_000);
    await tx
      .insert(journeySessions)
      .values({
        id: journeyId,
        institutionId: SEED_IDS.serendibInstId,
        branchId: SEED_IDS.serendibColomboBranchId,
        studentId: SEED_IDS.studentAaravId,
        journeyDate: new Date().toISOString().slice(0, 10),
        direction: "to_institution",
        state: "arrival_confirmed",
        lastConfirmedAt: confirmedAt,
        lastConfirmedMethod: "qr_checkin",
      })
      .onConflictDoNothing();

    await tx
      .insert(journeyEvents)
      .values({
        id: "11111111-1111-4111-8111-111111111702",
        institutionId: SEED_IDS.serendibInstId,
        journeySessionId: journeyId,
        state: "arrival_confirmed",
        verificationSource: "qr_checkin",
        isConfirmed: true,
        actorUserId: "demo-user-serendib-teacher",
        note: "Checked in at Colombo 04 main gate via opaque QR pass.",
        occurredAt: confirmedAt,
      })
      .onConflictDoNothing();

    // Sample LKR Fees & Balanced Double-Entry Opening Accounting Entry (LKR 8,500.00 = 850000 cents)
    const cashAccId = "11111111-1111-4111-8111-111111111801";
    const incomeAccId = "11111111-1111-4111-8111-111111111802";
    await tx
      .insert(accounts)
      .values([
        {
          id: cashAccId,
          institutionId: SEED_IDS.serendibInstId,
          code: "1000",
          name: "Cash on Hand (LKR)",
          accountType: "asset",
          isSystem: true,
        },
        {
          id: "11111111-1111-4111-8111-111111111803",
          institutionId: SEED_IDS.serendibInstId,
          code: "1100",
          name: "Commercial Bank LKR Account",
          accountType: "asset",
          isSystem: true,
        },
        {
          id: incomeAccId,
          institutionId: SEED_IDS.serendibInstId,
          code: "4000",
          name: "Monthly Tuition Fees Income",
          accountType: "income",
          isSystem: true,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(feeStructures)
      .values({
        id: "11111111-1111-4111-8111-111111111811",
        institutionId: SEED_IDS.serendibInstId,
        name: "A/L Combined Maths Monthly Fee",
        feeType: "monthly",
        amountMinor: 850000,
        currency: "LKR",
        billingCycle: "monthly",
      })
      .onConflictDoNothing();

    await tx
      .insert(invoices)
      .values({
        id: "11111111-1111-4111-8111-111111111821",
        institutionId: SEED_IDS.serendibInstId,
        studentId: SEED_IDS.studentAaravId,
        invoiceNumber: "INV-2026-0001",
        status: "paid",
        totalMinor: 850000,
        paidMinor: 850000,
        currency: "LKR",
        dueDate: "2026-12-05",
      })
      .onConflictDoNothing();

    await tx
      .insert(payments)
      .values({
        id: "11111111-1111-4111-8111-111111111831",
        institutionId: SEED_IDS.serendibInstId,
        studentId: SEED_IDS.studentAaravId,
        receiptNumber: "RCP-2026-0001",
        amountMinor: 850000,
        currency: "LKR",
        method: "cash",
        status: "completed",
      })
      .onConflictDoNothing();

    const journalId = "11111111-1111-4111-8111-111111111841";
    const insertedJournal = await tx
      .insert(journalEntries)
      .values({
        id: journalId,
        institutionId: SEED_IDS.serendibInstId,
        entryNumber: "JE-2026-0001",
        entryDate: "2026-11-30",
        description: "Tuition fee receipt RCP-2026-0001 (LKR 8,500.00)",
        status: "posted",
        postedByUserId: "demo-user-serendib-owner",
      })
      .onConflictDoNothing()
      .returning({ id: journalEntries.id });

    if (insertedJournal.length > 0) {
      await tx.insert(journalLines).values([
        {
          institutionId: SEED_IDS.serendibInstId,
          journalEntryId: journalId,
          accountId: cashAccId,
          debitMinor: 850000,
          creditMinor: 0,
          memo: "Cash received",
        },
        {
          institutionId: SEED_IDS.serendibInstId,
          journalEntryId: journalId,
          accountId: incomeAccId,
          debitMinor: 0,
          creditMinor: 850000,
          memo: "Tuition fee revenue",
        },
      ]);
    }

    await tx
      .insert(eventOutbox)
      .values({
        id: "11111111-1111-4111-8111-111111111901",
        institutionId: SEED_IDS.serendibInstId,
        eventType: "demo.seed.initialized",
        aggregateType: "institution",
        aggregateId: SEED_IDS.serendibInstId,
        payloadJson: { seededAt: new Date().toISOString(), environment: "development" },
      })
      .onConflictDoNothing();

    await tx
      .insert(auditLogs)
      .values({
        id: "11111111-1111-4111-8111-111111111902",
        institutionId: SEED_IDS.serendibInstId,
        actorUserId: "demo-user-serendib-owner",
        action: "institution.seeded",
        entityType: "institution",
        entityId: SEED_IDS.serendibInstId,
        metadataJson: { fictionalDemo: true },
      })
      .onConflictDoNothing();
  });
}

if (import.meta.main) {
  seedDatabase()
    .then(() => {
      console.log("Seeded EducationOS fictional Sri Lankan development data successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}

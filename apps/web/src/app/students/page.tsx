"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { People, ScanBarcode, UserAdd, Verify } from "@education-os/ui";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { PasswordField } from "@/components/password-strength";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

interface StudentItem {
  id: string;
  admissionNumber: string;
  studentLoginCode: string | null;
  opaqueQrToken: string;
  fullName: string;
  gradeLevel: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  status: string;
  portalAccessStatus: "inactive" | "active" | "expired";
  portalMonthlyFeeMinor: number;
  portalAccessExpiresAt: string | null;
}

export default function StudentsPage() {
  return (
    <AppShell>
      <StudentsContent />
    </AppShell>
  );
}

function StudentsContent() {
  const { data: me } = useAuthMe();
  const queryClient = useQueryClient();
  const canManage = me?.permissions.includes("student:manage") ?? false;

  const [showForm, setShowForm] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [gradeLevel, setGradeLevel] = React.useState("Grade 12");
  const [guardianName, setGuardianName] = React.useState("");
  const [guardianPhone, setGuardianPhone] = React.useState("");
  const [studentPassword, setStudentPassword] = React.useState("Student#2026");
  const [createdBanner, setCreatedBanner] = React.useState<{
    studentId: string;
    password: string;
  } | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  const { data, isLoading } = useQuery<{ items: StudentItem[]; pagination: { total: number } }>({
    queryKey: ["students", me?.activeInstitution?.id],
    queryFn: () => apiFetch("/api/v1/students?page=1&pageSize=30"),
    enabled: Boolean(me?.activeInstitution?.id && me.permissions.includes("student:read")),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ credentials: { studentId: string; initialPassword: string } }>("/api/v1/students", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          gradeLevel,
          guardianName,
          guardianPhone,
          studentPassword,
        }),
      }),
    onSuccess: async (res) => {
      setCreatedBanner({
        studentId: res.credentials.studentId,
        password: res.credentials.initialPassword,
      });
      setFullName("");
      setGuardianName("");
      setGuardianPhone("");
      setShowForm(false);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ["students"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiRequestError ? err.message : "Failed to add student");
    },
  });

  const activateMutation = useMutation({
    mutationFn: (studentId: string) =>
      apiFetch("/api/v1/billing/payments", {
        method: "POST",
        body: JSON.stringify({
          paymentCategory: "student_portal_monthly",
          studentId,
          method: "cash",
          referenceNumber: `STU-${Date.now().toString().slice(-6)}`,
          notes: "Monthly LKR 500 Student Portal Access activation",
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["students"] });
      await queryClient.invalidateQueries({ queryKey: ["billing"] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display ink-primary text-2xl font-bold">Students</h1>
          <p className="ink-secondary text-xs">
            Adding students is <strong>FREE</strong> • Student Portal Access: LKR 500/month per
            student via Student ID login
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="brand-bg touch-target inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
          >
            <UserAdd size={16} color="#ffffff" variant="Bulk" />
            <span>{showForm ? "Cancel" : "Add Student (Free)"}</span>
          </button>
        )}
      </div>

      {createdBanner && (
        <div className="apple-pill-emerald rounded-[22px] p-4 text-xs">
          <div className="font-bold">Student Created Successfully (Free)</div>
          <p className="mt-1">
            Share this <strong>Student ID</strong> so the student can log in:{" "}
            <code className="font-mono-code font-bold">{createdBanner.studentId}</code> • Password:{" "}
            <code className="font-mono-code font-bold">{createdBanner.password}</code>
          </p>
        </div>
      )}

      {showForm && canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="apple-card space-y-4 rounded-[26px] p-5"
        >
          <h2 className="font-display ink-primary text-sm font-bold">
            New Student Registration (Free for Institution)
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Student Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <input
              placeholder="Grade / Class (e.g. Grade 12 A/L)"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <input
              required
              placeholder="Guardian Full Name"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <input
              required
              placeholder="Guardian Phone (+94 77 ...)"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <div className="sm:col-span-2">
              <label className="ink-primary block text-xs font-semibold">
                Student Login Password
              </label>
              <PasswordField
                required
                placeholder="Create a secure password (min 8 chars)"
                value={studentPassword}
                onChange={(e) => setStudentPassword(e.target.value)}
              />
            </div>
          </div>
          {formError && <p className="apple-text-danger text-xs font-medium">{formError}</p>}
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="brand-bg touch-target rounded-full px-6 py-2.5 text-xs font-semibold"
          >
            {createMutation.isPending ? "Creating…" : "Create Student & Generate Student ID"}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="apple-card h-24 animate-pulse rounded-[24px]" />
          ))}
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="apple-card ink-secondary rounded-[26px] p-8 text-center text-sm">
          No students registered yet. Tap <strong>Add Student (Free)</strong> to generate a Student
          ID and QR pass.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {data?.items.map((s) => (
            <div key={s.id} className="apple-card rounded-[24px] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="brand-tint flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                    <People size={20} color="currentColor" variant="Bulk" />
                  </span>
                  <div>
                    <div className="font-display ink-primary text-sm font-bold">{s.fullName}</div>
                    <div className="font-mono-code brand-text text-xs font-semibold">
                      ID: {s.studentLoginCode ?? s.admissionNumber}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    s.portalAccessStatus === "active"
                      ? "apple-pill-emerald"
                      : "apple-notice-amber"
                  }`}
                >
                  {s.portalAccessStatus === "active" && (
                    <Verify size={13} color="currentColor" variant="Bulk" />
                  )}
                  {s.portalAccessStatus === "active" ? "Portal Active" : "Portal Inactive"}
                </span>
              </div>

              <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs">
                <div className="ink-secondary">
                  {s.gradeLevel ? `${s.gradeLevel} • ` : ""}
                  {s.guardianName ? `Guardian: ${s.guardianName}` : "Opaque QR Ready"}
                </div>
                <span className="font-mono-code ink-muted inline-flex items-center gap-1 text-[10px]">
                  <ScanBarcode size={13} color="currentColor" variant="Linear" />
                  {s.opaqueQrToken.slice(0, 12)}…
                </span>
              </div>

              {s.portalAccessStatus !== "active" && (
                <button
                  type="button"
                  disabled={activateMutation.isPending}
                  onClick={() => activateMutation.mutate(s.id)}
                  className="brand-bg touch-target w-full rounded-full py-2 text-xs font-semibold"
                >
                  Activate Student Portal (LKR 500 / mo)
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

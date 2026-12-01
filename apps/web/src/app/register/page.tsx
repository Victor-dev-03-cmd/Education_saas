"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  INSTITUTION_TYPES,
  publicRegisterInstitutionSchema,
  publicRoleSignupSchema,
  studentIdSignInSchema,
  type Locale,
  type PublicRegisterInstitutionInput,
  type PublicRoleSignupInput,
  type StudentIdSignInInput,
} from "@education-os/contracts";
import { LOCALE_LABELS } from "@education-os/i18n";
import {
  Building,
  Global,
  MagicStar,
  Moon,
  People,
  ProfileCircle,
  ShieldTick,
  Sun1,
  Verify,
  type AppearanceMode,
} from "@education-os/ui";
import { useAppUi } from "@/components/providers";
import { PasswordField } from "@/components/password-strength";

type SignupTab = "education_centre" | "teacher" | "parent_guardian" | "student";

const SIGNUP_ROLES: Array<{
  id: SignupTab;
  label: string;
  sub: string;
  icon: typeof Building;
}> = [
  { id: "education_centre", label: "Education Centre", sub: "Free registration", icon: Building },
  { id: "teacher", label: "Teacher", sub: "Join your centre", icon: People },
  { id: "parent_guardian", label: "Parent", sub: "Link Student ID", icon: ShieldTick },
  { id: "student", label: "Student", sub: "Use Student ID", icon: ProfileCircle },
];

export default function RegisterPage() {
  const router = useRouter();
  const { locale, setLocale, appearance, setAppearance } = useAppUi();
  const [selectedRole, setSelectedRole] = React.useState<SignupTab>("education_centre");
  const [serverError, setServerError] = React.useState<string | null>(null);

  const centreForm = useForm({
    resolver: zodResolver(publicRegisterInstitutionSchema),
    defaultValues: {
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      password: "",
      institutionName: "",
      institutionType: "tuition_centre" as const,
      city: "Colombo",
      address: "",
      defaultLocale: locale,
      primaryColor: "#0071E3",
    },
  });

  const roleForm = useForm<PublicRoleSignupInput>({
    resolver: zodResolver(publicRoleSignupSchema),
    defaultValues: {
      role: "teacher",
      fullName: "",
      email: "",
      phone: "",
      password: "",
      institutionSlug: "",
      studentIdCode: "",
    },
  });

  const studentForm = useForm<StudentIdSignInInput>({
    resolver: zodResolver(studentIdSignInSchema),
    defaultValues: { studentId: "", password: "" },
  });

  const centrePasswordValue = centreForm.watch("password");
  const rolePasswordValue = roleForm.watch("password");
  const studentPasswordValue = studentForm.watch("password");

  React.useEffect(() => {
    if (selectedRole === "teacher" || selectedRole === "parent_guardian") {
      roleForm.setValue("role", selectedRole);
    }
    setServerError(null);
  }, [selectedRole, roleForm]);

  async function onCentreSubmit(values: PublicRegisterInstitutionInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/v1/public/register-institution", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setServerError(body?.error?.message ?? "Registration failed. Please check your details.");
        return;
      }
      router.replace("/");
    } catch {
      setServerError("Network error while registering. Please try again.");
    }
  }

  async function onRoleSubmit(values: PublicRoleSignupInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/v1/public/signup-role", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setServerError(body?.error?.message ?? "Account creation failed.");
        return;
      }
      router.replace("/");
    } catch {
      setServerError("Network error while creating account. Please try again.");
    }
  }

  async function onStudentLogin(values: StudentIdSignInInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/v1/public/student-login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: values.studentId.trim().toUpperCase(),
          password: values.password,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setServerError(body?.error?.message ?? "Invalid Student ID or password.");
        return;
      }
      router.replace("/");
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  function cycleAppearance() {
    const order: AppearanceMode[] = ["tinted", "light", "dark"];
    setAppearance(order[(order.indexOf(appearance) + 1) % order.length] ?? "tinted");
  }

  return (
    <div className="min-h-screen px-4 py-5 md:px-8">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between">
        <Link href="/login" className="flex items-center gap-2.5">
          <div className="brand-bg flex h-9 w-9 items-center justify-center rounded-2xl text-sm font-bold">
            E
          </div>
          <span className="font-display ink-primary text-sm font-bold">EducationOS</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleAppearance}
            aria-label="Toggle appearance"
            className="apple-input flex h-10 w-10 items-center justify-center rounded-full"
          >
            {appearance === "dark" ? (
              <Moon size={19} color="currentColor" variant="Bulk" />
            ) : appearance === "light" ? (
              <Sun1 size={19} color="currentColor" variant="Bulk" />
            ) : (
              <MagicStar size={19} color="currentColor" variant="Bulk" />
            )}
          </button>
          <div className="apple-input relative flex h-10 w-10 items-center justify-center rounded-full">
            <Global size={19} color="currentColor" variant="Bulk" className="pointer-events-none" />
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            >
              {(["en", "ta", "si"] as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto my-6 max-w-2xl space-y-5">
        <section className="apple-card rounded-[28px] p-6 sm:p-7">
          <h1 className="font-display ink-primary text-2xl font-bold">Create Account</h1>
          <p className="ink-secondary mt-1 text-xs">
            Choose your role below to get started with EducationOS.
          </p>

          {/* 4-Role Selector (Strictly NO Admin option) */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {SIGNUP_ROLES.map((item) => {
              const Icon = item.icon;
              const active = selectedRole === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedRole(item.id)}
                  className={`touch-target flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                    active
                      ? "brand-tint border-[var(--brand-primary)]"
                      : "surface-elevated border-hairline"
                  }`}
                >
                  <Icon
                    size={20}
                    color="currentColor"
                    variant={active ? "Bulk" : "Linear"}
                  />
                  <span className="ink-primary mt-2 text-xs font-bold">{item.label}</span>
                  <span className="ink-muted text-[10px]">{item.sub}</span>
                </button>
              );
            })}
          </div>

          {/* 1. EDUCATION CENTRE FORM */}
          {selectedRole === "education_centre" && (
            <>
              <div className="surface-elevated mt-5 grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 text-xs sm:grid-cols-3">
                <div>
                  <div className="ink-muted">Signup & Adding Students</div>
                  <div className="font-display apple-text-emerald mt-0.5 text-sm font-bold">
                    FREE
                  </div>
                </div>
                <div>
                  <div className="ink-muted">Education Centre Plan</div>
                  <div className="font-display brand-text mt-0.5 text-sm font-bold">
                    LKR 3,000 / mo
                  </div>
                </div>
                <div>
                  <div className="ink-muted">Student Portal Access</div>
                  <div className="font-display ink-primary mt-0.5 text-sm font-bold">
                    LKR 500 / mo / student
                  </div>
                </div>
              </div>

              <form
                onSubmit={centreForm.handleSubmit(onCentreSubmit)}
                className="mt-5 space-y-4"
                noValidate
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="ink-primary block text-xs font-semibold">
                      Education Centre Name
                    </label>
                    <input
                      {...centreForm.register("institutionName")}
                      placeholder="e.g. Royal Science Academy"
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                    {centreForm.formState.errors.institutionName && (
                      <p className="apple-text-danger mt-1 text-xs">
                        {centreForm.formState.errors.institutionName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="ink-primary block text-xs font-semibold">Category</label>
                    <select
                      {...centreForm.register("institutionType")}
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    >
                      {INSTITUTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="ink-primary block text-xs font-semibold">City / District</label>
                    <input
                      {...centreForm.register("city")}
                      placeholder="Colombo / Kandy / Jaffna"
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="ink-primary block text-xs font-semibold">Address</label>
                    <input
                      {...centreForm.register("address")}
                      placeholder="Street address"
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="ink-primary block text-xs font-semibold">Owner Full Name</label>
                    <input
                      {...centreForm.register("ownerName")}
                      placeholder="Your full name"
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                    {centreForm.formState.errors.ownerName && (
                      <p className="apple-text-danger mt-1 text-xs">
                        {centreForm.formState.errors.ownerName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="ink-primary block text-xs font-semibold">Phone</label>
                    <input
                      {...centreForm.register("ownerPhone")}
                      placeholder="+94 77 123 4567"
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="ink-primary block text-xs font-semibold">Email</label>
                    <input
                      type="email"
                      {...centreForm.register("ownerEmail")}
                      placeholder="you@academy.lk"
                      className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                    {centreForm.formState.errors.ownerEmail && (
                      <p className="apple-text-danger mt-1 text-xs">
                        {centreForm.formState.errors.ownerEmail.message}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="ink-primary block text-xs font-semibold">Password</label>
                    <PasswordField
                      autoComplete="new-password"
                      watchedValue={centrePasswordValue}
                      {...centreForm.register("password")}
                      placeholder="Create a secure password (min 8 characters)"
                    />
                    {centreForm.formState.errors.password && (
                      <p className="apple-text-danger mt-1 text-xs">
                        {centreForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>
                </div>

                {serverError && (
                  <div role="alert" className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium">
                    {serverError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={centreForm.formState.isSubmitting}
                  className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
                >
                  <Verify size={18} color="#ffffff" variant="Bulk" />
                  <span>
                    {centreForm.formState.isSubmitting
                      ? "Creating Education Centre…"
                      : "Register Education Centre (Free)"}
                  </span>
                </button>
              </form>
            </>
          )}

          {/* 2. TEACHER / 3. PARENT FORM */}
          {(selectedRole === "teacher" || selectedRole === "parent_guardian") && (
            <form
              onSubmit={roleForm.handleSubmit(onRoleSubmit)}
              className="mt-5 space-y-4"
              noValidate
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="ink-primary block text-xs font-semibold">Full Name</label>
                  <input
                    {...roleForm.register("fullName")}
                    placeholder="Your full name"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {roleForm.formState.errors.fullName && (
                    <p className="apple-text-danger mt-1 text-xs">
                      {roleForm.formState.errors.fullName.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="ink-primary block text-xs font-semibold">Phone</label>
                  <input
                    {...roleForm.register("phone")}
                    placeholder="+94 77 123 4567"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {roleForm.formState.errors.phone && (
                    <p className="apple-text-danger mt-1 text-xs">
                      {roleForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="ink-primary block text-xs font-semibold">Email</label>
                  <input
                    type="email"
                    {...roleForm.register("email")}
                    placeholder="you@example.com"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {roleForm.formState.errors.email && (
                    <p className="apple-text-danger mt-1 text-xs">
                      {roleForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="ink-primary block text-xs font-semibold">Password</label>
                  <PasswordField
                    autoComplete="new-password"
                    watchedValue={rolePasswordValue}
                    {...roleForm.register("password")}
                    placeholder="Create a secure password (min 8 characters)"
                  />
                  {roleForm.formState.errors.password && (
                    <p className="apple-text-danger mt-1 text-xs">
                      {roleForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                {selectedRole === "teacher" ? (
                  <div className="sm:col-span-2">
                    <label className="ink-primary block text-xs font-semibold">
                      Education Centre Code / Slug
                    </label>
                    <input
                      {...roleForm.register("institutionSlug")}
                      placeholder="e.g. royal-science-academy-xxxx (from your centre admin)"
                      className="apple-input font-mono-code touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="ink-primary block text-xs font-semibold">
                      Child&apos;s Student ID
                    </label>
                    <input
                      {...roleForm.register("studentIdCode")}
                      placeholder="e.g. ROY-2026-0001 (from your Education Centre)"
                      className="apple-input font-mono-code touch-target mt-1 w-full rounded-2xl px-3.5 text-sm uppercase"
                    />
                  </div>
                )}
              </div>

              {serverError && (
                <div role="alert" className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium">
                  {serverError}
                </div>
              )}

              <button
                type="submit"
                disabled={roleForm.formState.isSubmitting}
                className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
              >
                <span>
                  {roleForm.formState.isSubmitting
                    ? "Creating Account…"
                    : selectedRole === "teacher"
                      ? "Create Teacher Account"
                      : "Create Parent Account"}
                </span>
              </button>
            </form>
          )}

          {/* 4. STUDENT (ID LOGIN) */}
          {selectedRole === "student" && (
            <form
              onSubmit={studentForm.handleSubmit(onStudentLogin)}
              className="mt-5 space-y-4"
              noValidate
            >
              <div className="surface-elevated rounded-2xl p-4 text-xs ink-secondary">
                Your Education Centre creates your Student profile for <strong>FREE</strong> and
                issues your unique <strong>Student ID</strong>. Sign in below with your Student ID
                (Portal Access: <strong>LKR 500 / month</strong>).
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="ink-primary block text-xs font-semibold">Student ID</label>
                  <input
                    {...studentForm.register("studentId")}
                    placeholder="e.g. ROY-2026-0001"
                    className="apple-input font-mono-code touch-target mt-1 w-full rounded-2xl px-3.5 text-sm uppercase"
                  />
                  {studentForm.formState.errors.studentId && (
                    <p className="apple-text-danger mt-1 text-xs">
                      {studentForm.formState.errors.studentId.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="ink-primary block text-xs font-semibold">Password</label>
                  <PasswordField
                    autoComplete="current-password"
                    watchedValue={studentPasswordValue}
                    compactStrength
                    {...studentForm.register("password")}
                    placeholder="Password from your centre"
                  />
                  {studentForm.formState.errors.password && (
                    <p className="apple-text-danger mt-1 text-xs">
                      {studentForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
              </div>

              {serverError && (
                <div role="alert" className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium">
                  {serverError}
                </div>
              )}

              <button
                type="submit"
                disabled={studentForm.formState.isSubmitting}
                className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
              >
                <ProfileCircle size={18} color="#ffffff" variant="Bulk" />
                <span>Sign in with Student ID</span>
              </button>
            </form>
          )}

          <div className="border-hairline mt-6 border-t pt-4 text-center">
            <Link href="/login" className="brand-text text-xs font-semibold hover:underline">
              Already have an account? Sign in
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

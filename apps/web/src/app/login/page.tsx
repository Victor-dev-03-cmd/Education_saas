"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  signInSchema,
  studentIdSignInSchema,
  type Locale,
} from "@education-os/contracts";
import { LOCALE_LABELS, t } from "@education-os/i18n";
import {
  Global,
  Lock1,
  MagicStar,
  Moon,
  ProfileCircle,
  Sun1,
  UserAdd,
  Verify,
  type AppearanceMode,
} from "@education-os/ui";
import { useAppUi } from "@/components/providers";
import { PasswordField } from "@/components/password-strength";

interface SignInForm {
  email: string;
  password: string;
}

interface StudentLoginForm {
  studentId: string;
  password: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { locale, setLocale, appearance, setAppearance } = useAppUi();
  const [loginMode, setLoginMode] = React.useState<"email" | "student">("email");
  const [serverError, setServerError] = React.useState<string | null>(null);

  const emailForm = useForm<SignInForm>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const studentForm = useForm<StudentLoginForm>({
    resolver: zodResolver(studentIdSignInSchema),
    defaultValues: { studentId: "", password: "" },
  });

  const emailPasswordValue = emailForm.watch("password");
  const studentPasswordValue = studentForm.watch("password");

  async function onEmailSubmit(values: SignInForm) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.email.trim().toLowerCase(),
          password: values.password,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: { message?: string };
          message?: string;
        } | null;
        if (res.status >= 500) {
          setServerError(
            errBody?.error?.message ??
              errBody?.message ??
              `Server error (HTTP ${res.status}). Verify DATABASE_URL (Supabase Transaction Pooler port 6543) and AUTH_SECRET in Vercel Environment Variables.`,
          );
        } else {
          setServerError(t(locale, "auth.invalidCredentials"));
        }
        return;
      }
      router.replace("/");
    } catch {
      setServerError("Cannot connect to server. Please try again.");
    }
  }

  async function onStudentSubmit(values: StudentLoginForm) {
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
        const errBody = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setServerError(errBody?.error?.message ?? "Invalid Student ID or password.");
        return;
      }
      router.replace("/");
    } catch {
      setServerError("Cannot connect to server. Please try again.");
    }
  }

  function cycleAppearance() {
    const order: AppearanceMode[] = ["tinted", "light", "dark"];
    setAppearance(order[(order.indexOf(appearance) + 1) % order.length] ?? "tinted");
  }

  return (
    <div className="flex min-h-screen flex-col justify-between px-4 py-5 md:px-8 md:py-7">
      {/* Minimal Apple Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="brand-bg flex h-9 w-9 items-center justify-center rounded-2xl text-sm font-bold">
            E
          </div>
          <span className="font-display ink-primary text-sm font-bold">{t(locale, "app.name")}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleAppearance}
            aria-label="Toggle appearance"
            title={`Theme: ${appearance}`}
            className="apple-input flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
          >
            {appearance === "dark" ? (
              <Moon size={19} color="currentColor" variant="Bulk" />
            ) : appearance === "light" ? (
              <Sun1 size={19} color="currentColor" variant="Bulk" />
            ) : (
              <MagicStar size={19} color="currentColor" variant="Bulk" />
            )}
          </button>

          <div
            title={`Language: ${LOCALE_LABELS[locale]}`}
            className="apple-input relative flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
          >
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

      {/* Clean Production Split Layout — Zero Demo Cards */}
      <main className="mx-auto my-6 grid w-full max-w-5xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <section className="relative overflow-hidden rounded-[30px] shadow-[0_24px_50px_-18px_rgba(15,23,42,0.3)] lg:col-span-6">
          <img
            src="/images/campus-hero.jpg"
            alt="EducationOS Sri Lanka campus"
            className="h-44 w-full object-cover lg:h-full lg:min-h-[520px]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />

          <div className="absolute inset-0 flex flex-col justify-end p-5 text-white lg:p-8">
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold tracking-tight text-white lg:text-3xl">
                Modern Education ERP & Child Safety for Sri Lanka.
              </h2>
              <p className="hidden text-sm leading-relaxed text-white/85 lg:block">
                Free registration for Education Centres, schools, and colleges. Add students for
                free — LKR 3,000/month institution plan and LKR 500/month student portal access via
                Student ID.
              </p>

              <div className="hidden items-center gap-3 pt-2 lg:flex">
                <div className="flex -space-x-2.5">
                  <img
                    src="/images/student-aarav.jpg"
                    alt="Student"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-white/80"
                  />
                  <img
                    src="/images/student-minuli.jpg"
                    alt="Student"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-white/80"
                  />
                </div>
                <div className="text-xs text-white/90">
                  <div className="flex items-center gap-1 font-semibold">
                    <Verify size={14} color="#34D399" variant="Bulk" />
                    <span>Education Centre • Teacher • Parent • Student</span>
                  </div>
                  <div className="text-white/70">EN • தமிழ் • සිංහල • Installable PWA</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sign In & Create Account Card */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <section className="apple-card rounded-[28px] p-6 sm:p-7">
            <h1 className="font-display ink-primary text-2xl font-bold">
              {t(locale, "auth.signInTitle")}
            </h1>
            <p className="ink-secondary mt-1 text-sm">{t(locale, "auth.signInSubtitle")}</p>

            <div className="surface-elevated mt-5 grid grid-cols-2 gap-1 rounded-2xl p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMode("email");
                  setServerError(null);
                }}
                className={`touch-target rounded-xl px-3 text-xs font-semibold transition ${
                  loginMode === "email" ? "brand-bg" : "ink-secondary"
                }`}
              >
                Email Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode("student");
                  setServerError(null);
                }}
                className={`touch-target rounded-xl px-3 text-xs font-semibold transition ${
                  loginMode === "student" ? "brand-bg" : "ink-secondary"
                }`}
              >
                Student ID Login
              </button>
            </div>

            {loginMode === "email" ? (
              <form
                onSubmit={emailForm.handleSubmit(onEmailSubmit)}
                className="mt-5 space-y-4"
                noValidate
              >
                <div>
                  <label htmlFor="email" className="ink-primary block text-xs font-semibold">
                    {t(locale, "auth.email")}
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    {...emailForm.register("email")}
                    className="apple-input touch-target mt-1.5 w-full rounded-2xl px-4 text-sm"
                    placeholder="you@example.com"
                  />
                  {emailForm.formState.errors.email && (
                    <p className="apple-text-danger mt-1 text-xs font-medium">
                      {emailForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="password" className="ink-primary block text-xs font-semibold">
                    {t(locale, "auth.password")}
                  </label>
                  <PasswordField
                    id="password"
                    autoComplete="current-password"
                    watchedValue={emailPasswordValue}
                    {...emailForm.register("password")}
                    placeholder="••••••••••••"
                  />
                  {emailForm.formState.errors.password && (
                    <p className="apple-text-danger mt-1 text-xs font-medium">
                      {emailForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                {serverError && (
                  <div role="alert" className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium">
                    {serverError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={emailForm.formState.isSubmitting}
                  className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60"
                >
                  <Lock1 size={18} color="#ffffff" variant="Bulk" />
                  <span>
                    {emailForm.formState.isSubmitting
                      ? t(locale, "auth.signingIn")
                      : t(locale, "auth.signInButton")}
                  </span>
                </button>
              </form>
            ) : (
              <form
                onSubmit={studentForm.handleSubmit(onStudentSubmit)}
                className="mt-5 space-y-4"
                noValidate
              >
                <div>
                  <label htmlFor="studentId" className="ink-primary block text-xs font-semibold">
                    Student ID
                  </label>
                  <input
                    id="studentId"
                    type="text"
                    {...studentForm.register("studentId")}
                    className="apple-input font-mono-code touch-target mt-1.5 w-full rounded-2xl px-4 text-sm uppercase"
                    placeholder="e.g. ROY-2026-0001"
                  />
                  {studentForm.formState.errors.studentId && (
                    <p className="apple-text-danger mt-1 text-xs font-medium">
                      {studentForm.formState.errors.studentId.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="studentPassword" className="ink-primary block text-xs font-semibold">
                    Password
                  </label>
                  <PasswordField
                    id="studentPassword"
                    autoComplete="current-password"
                    watchedValue={studentPasswordValue}
                    compactStrength
                    {...studentForm.register("password")}
                    placeholder="••••••••"
                  />
                  {studentForm.formState.errors.password && (
                    <p className="apple-text-danger mt-1 text-xs font-medium">
                      {studentForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                {serverError && (
                  <div role="alert" className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium">
                    {serverError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={studentForm.formState.isSubmitting}
                  className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60"
                >
                  <ProfileCircle size={18} color="#ffffff" variant="Bulk" />
                  <span>
                    {studentForm.formState.isSubmitting ? "Signing in…" : "Sign in with Student ID"}
                  </span>
                </button>
              </form>
            )}

            <div className="border-hairline mt-6 border-t pt-5">
              <Link
                href="/register"
                className="surface-elevated border-hairline touch-target flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ink-primary transition hover:border-[var(--brand-primary)]"
              >
                <UserAdd size={17} color="currentColor" variant="Bulk" className="brand-text" />
                <span>Create Account (Education Centre / Teacher / Parent / Student)</span>
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="ink-muted mx-auto w-full max-w-5xl text-center text-xs">
        EducationOS • Multi-Tenant Education ERP & Student Safety
      </footer>
    </div>
  );
}

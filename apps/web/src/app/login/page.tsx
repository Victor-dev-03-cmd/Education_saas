"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, type Locale } from "@education-os/contracts";
import { LOCALE_LABELS, t } from "@education-os/i18n";
import {
  Global,
  Lock1,
  MagicStar,
  Moon,
  ShieldTick,
  Sun1,
  Verify,
  type AppearanceMode,
} from "@education-os/ui";
import { useAppUi } from "@/components/providers";

interface SignInForm {
  email: string;
  password: string;
}

const DEMO_ACCOUNTS = [
  { label: "Institution Owner (Serendib)", email: "owner@serendib.demo.lk", role: "Owner" },
  { label: "Parent / Guardian (Kavitha)", email: "parent.kavitha@serendib.demo.lk", role: "Parent" },
  { label: "Teacher (Nimal)", email: "teacher.nimal@serendib.demo.lk", role: "Teacher" },
  { label: "Platform Super Admin", email: "superadmin@educationos.demo.lk", role: "Super Admin" },
  { label: "Tenant 2 Owner (Horizon)", email: "owner@horizon.demo.lk", role: "Tenant 2" },
];

export default function LoginPage() {
  const router = useRouter();
  const { locale, setLocale, appearance, setAppearance } = useAppUi();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignInForm>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: SignInForm) {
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
        if (res.status >= 500) {
          setServerError(
            "Backend API is unreachable (HTTP " +
              res.status +
              "). Deploy apps/api and set API_URL in Vercel Environment Variables.",
          );
        } else {
          setServerError(t(locale, "auth.invalidCredentials"));
        }
        return;
      }
      router.replace("/");
    } catch {
      setServerError(
        "Cannot connect to the backend API server. Check that apps/api is running and API_URL is configured.",
      );
    }
  }

  function fillDemo(email: string) {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "DemoPass#2026!", { shouldValidate: true });
    setServerError(null);
  }

  function cycleAppearance() {
    const order: AppearanceMode[] = ["tinted", "light", "dark"];
    setAppearance(order[(order.indexOf(appearance) + 1) % order.length] ?? "tinted");
  }

  return (
    <div className="flex min-h-screen flex-col justify-between px-4 py-5 md:px-8 md:py-7">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="brand-bg flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-bold">
            E
          </div>
          <div>
            <div className="font-display ink-primary text-sm font-bold">{t(locale, "app.name")}</div>
            <div className="ink-secondary text-xs">Sri Lanka • LKR • Asia/Colombo</div>
          </div>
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

      {/* Main Split Editorial Apple Layout */}
      <main className="mx-auto my-6 grid w-full max-w-5xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Visual Editorial Showcase Column */}
        <section className="relative overflow-hidden rounded-[30px] shadow-[0_24px_50px_-18px_rgba(15,23,42,0.3)] lg:col-span-6">
          <img
            src="/images/campus-hero.jpg"
            alt="EducationOS Sri Lanka campus"
            className="h-44 w-full object-cover lg:h-full lg:min-h-[540px]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />

          <div className="absolute inset-0 flex flex-col justify-between p-5 text-white lg:p-8">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-xs font-semibold backdrop-blur-md">
              <ShieldTick size={15} color="#ffffff" variant="Bulk" />
              {t(locale, "app.demoBadge")}
            </span>

            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold tracking-tight text-white lg:text-3xl">
                Modern Education ERP & Child Safety for Sri Lanka.
              </h2>
              <p className="hidden text-sm leading-relaxed text-white/85 lg:block">
                Built mobile-first with multi-tenant PostgreSQL RLS, LKR double-entry accounting,
                verified arrival check-ins, and native Tamil, Sinhala, and English typography.
              </p>

              <div className="hidden items-center gap-3 pt-2 lg:flex">
                <div className="flex -space-x-2.5">
                  <img
                    src="/images/student-aarav.jpg"
                    alt="Student scholar"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-white/80"
                  />
                  <img
                    src="/images/student-minuli.jpg"
                    alt="Student scholar"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-white/80"
                  />
                </div>
                <div className="text-xs text-white/90">
                  <div className="flex items-center gap-1 font-semibold">
                    <Verify size={14} color="#34D399" variant="Bulk" />
                    <span>Zero-Trust Multi-Tenant Protection</span>
                  </div>
                  <div className="text-white/70">PWA Installable • Offline App Shell</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sign-in & Demo Accounts Column */}
        <div className="flex flex-col justify-center space-y-4 lg:col-span-6">
          <section className="apple-card rounded-[28px] p-6 sm:p-7">
            <h1 className="font-display ink-primary text-2xl font-bold">
              {t(locale, "auth.signInTitle")}
            </h1>
            <p className="ink-secondary mt-1 text-sm">{t(locale, "auth.signInSubtitle")}</p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="ink-primary block text-xs font-semibold">
                  {t(locale, "auth.email")}
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                  className="apple-input touch-target mt-1.5 w-full rounded-2xl px-4 text-sm"
                  placeholder="owner@serendib.demo.lk"
                />
                {errors.email && (
                  <p className="apple-text-danger mt-1 text-xs font-medium">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="ink-primary block text-xs font-semibold">
                  {t(locale, "auth.password")}
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  {...register("password")}
                  className="apple-input touch-target mt-1.5 w-full rounded-2xl px-4 text-sm"
                  placeholder="••••••••••••"
                />
                {errors.password && (
                  <p className="apple-text-danger mt-1 text-xs font-medium">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium"
                >
                  {serverError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60"
              >
                <Lock1 size={18} color="#ffffff" variant="Bulk" />
                <span>
                  {isSubmitting ? t(locale, "auth.signingIn") : t(locale, "auth.signInButton")}
                </span>
              </button>
            </form>
          </section>

          <section className="apple-card rounded-[26px] p-4 sm:p-5">
            <h2 className="ink-secondary text-xs font-bold tracking-wide uppercase">
              {t(locale, "auth.demoAccountsTitle")}
            </h2>
            <p className="ink-muted mt-1 text-xs">{t(locale, "auth.demoAccountsHint")}</p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => fillDemo(acct.email)}
                  className="surface-elevated border-hairline touch-target flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-xs transition hover:border-[var(--brand-primary)] active:scale-[0.99]"
                >
                  <div>
                    <div className="ink-primary font-semibold">{acct.label}</div>
                    <div className="ink-secondary">{acct.email}</div>
                  </div>
                  <span className="brand-tint rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                    {acct.role}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className="ink-muted mx-auto w-full max-w-5xl text-center text-xs">
        EducationOS PWA • HTTP-only session cookies • PostgreSQL Kernel RLS
      </footer>
    </div>
  );
}

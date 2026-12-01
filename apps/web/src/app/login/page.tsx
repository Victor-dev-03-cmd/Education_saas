"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, type Locale } from "@education-os/contracts";
import { LOCALE_LABELS, t } from "@education-os/i18n";
import { IconsaxLock1, IconsaxShieldTick } from "@education-os/ui";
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
  const { locale, setLocale } = useAppUi();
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
        setServerError(t(locale, "auth.invalidCredentials"));
        return;
      }
      router.replace("/");
    } catch {
      setServerError(t(locale, "auth.invalidCredentials"));
    }
  }

  function fillDemo(email: string) {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "DemoPass#2026!", { shouldValidate: true });
    setServerError(null);
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="brand-bg flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold shadow-xs">
            E
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">{t(locale, "app.name")}</div>
            <div className="text-xs text-slate-500">Sri Lanka • LKR • Asia/Colombo</div>
          </div>
        </div>

        <select
          aria-label="Language"
          value={locale}
          onChange={(e) => setLocale(e.target.value as Locale)}
          className="touch-target rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
        >
          {(["en", "ta", "si"] as Locale[]).map((code) => (
            <option key={code} value={code}>
              {LOCALE_LABELS[code]}
            </option>
          ))}
        </select>
      </div>

      <main className="mx-auto my-6 w-full max-w-md space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
              <IconsaxShieldTick size={14} />
              {t(locale, "app.demoBadge")}
            </span>
            <h1 className="mt-3 text-xl font-bold text-slate-900">{t(locale, "auth.signInTitle")}</h1>
            <p className="mt-1 text-sm text-slate-600">{t(locale, "auth.signInSubtitle")}</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-800">
                {t(locale, "auth.email")}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="touch-target mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                placeholder="owner@serendib.demo.lk"
              />
              {errors.email && (
                <p className="mt-1 text-xs font-medium text-rose-700">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-800">
                {t(locale, "auth.password")}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register("password")}
                className="touch-target mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                placeholder="••••••••••••"
              />
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-rose-700">{errors.password.message}</p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-xs transition-opacity disabled:opacity-60"
            >
              <IconsaxLock1 size={18} />
              <span>{isSubmitting ? t(locale, "auth.signingIn") : t(locale, "auth.signInButton")}</span>
            </button>
          </form>
        </section>

        {/* Clearly labeled fictional development demo accounts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
            {t(locale, "auth.demoAccountsTitle")}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{t(locale, "auth.demoAccountsHint")}</p>
          <div className="mt-3 grid grid-cols-1 gap-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => fillDemo(acct.email)}
                className="touch-target flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-teal-600 hover:bg-teal-50/40"
              >
                <div>
                  <div className="font-semibold text-slate-900">{acct.label}</div>
                  <div className="text-slate-500">{acct.email}</div>
                </div>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 font-semibold text-slate-700">
                  {acct.role}
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-slate-500">
        EducationOS PWA • HTTP-only session cookies • Multi-tenant PostgreSQL RLS
      </footer>
    </div>
  );
}

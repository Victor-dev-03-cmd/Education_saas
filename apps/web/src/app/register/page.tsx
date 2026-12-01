"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  INSTITUTION_TYPES,
  publicRegisterInstitutionSchema,
  type Locale,
  type PublicRegisterInstitutionInput,
} from "@education-os/contracts";
import { LOCALE_LABELS } from "@education-os/i18n";
import { Building, Global, MagicStar, Moon, Sun1, Verify, type AppearanceMode } from "@education-os/ui";
import { useAppUi } from "@/components/providers";

export default function RegisterInstitutionPage() {
  const router = useRouter();
  const { locale, setLocale, appearance, setAppearance } = useAppUi();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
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

  async function onSubmit(values: PublicRegisterInstitutionInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/v1/public/register-institution", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setServerError(body?.error?.message ?? "Registration failed. Please check your details.");
        return;
      }
      router.replace("/");
    } catch {
      setServerError("Network error while registering. Please try again.");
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="apple-pill-emerald inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold">
                <Verify size={14} color="currentColor" variant="Bulk" />
                100% Free Registration
              </span>
              <h1 className="font-display ink-primary mt-2 text-2xl font-bold">
                Register Your Education Centre
              </h1>
              <p className="ink-secondary mt-1 text-xs">
                Tuition centres, schools, colleges, Montessori & multi-branch academies in Sri Lanka.
              </p>
            </div>
          </div>

          {/* Transparent Sri Lanka LKR Pricing Summary */}
          <div className="surface-elevated mt-5 grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 text-xs sm:grid-cols-3">
            <div>
              <div className="ink-muted">Registration & Adding Students</div>
              <div className="font-display ink-primary mt-0.5 text-sm font-bold">FREE</div>
            </div>
            <div>
              <div className="ink-muted">Institution Plan</div>
              <div className="font-display brand-text mt-0.5 text-sm font-bold">LKR 3,000 / mo</div>
            </div>
            <div>
              <div className="ink-muted">Student Portal Access</div>
              <div className="font-display ink-primary mt-0.5 text-sm font-bold">
                LKR 500 / mo / student
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
            <div className="space-y-3">
              <h2 className="ink-secondary text-xs font-bold tracking-wide uppercase">
                1. Institution Details
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="ink-primary block text-xs font-semibold">Institution Name</label>
                  <input
                    {...register("institutionName")}
                    placeholder="e.g. Royal Science Academy"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {errors.institutionName && (
                    <p className="apple-text-danger mt-1 text-xs">{errors.institutionName.message}</p>
                  )}
                </div>

                <div>
                  <label className="ink-primary block text-xs font-semibold">Category</label>
                  <select
                    {...register("institutionType")}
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
                    {...register("city")}
                    placeholder="Colombo / Kandy / Jaffna"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {errors.city && <p className="apple-text-danger mt-1 text-xs">{errors.city.message}</p>}
                </div>

                <div>
                  <label className="ink-primary block text-xs font-semibold">Address (Optional)</label>
                  <input
                    {...register("address")}
                    placeholder="Street address"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="border-hairline space-y-3 border-t pt-5">
              <h2 className="ink-secondary text-xs font-bold tracking-wide uppercase">
                2. Owner / Admin Account
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="ink-primary block text-xs font-semibold">Full Name</label>
                  <input
                    {...register("ownerName")}
                    placeholder="Principal / Owner name"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {errors.ownerName && (
                    <p className="apple-text-danger mt-1 text-xs">{errors.ownerName.message}</p>
                  )}
                </div>

                <div>
                  <label className="ink-primary block text-xs font-semibold">Phone (Sri Lanka)</label>
                  <input
                    {...register("ownerPhone")}
                    placeholder="+94 77 123 4567"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {errors.ownerPhone && (
                    <p className="apple-text-danger mt-1 text-xs">{errors.ownerPhone.message}</p>
                  )}
                </div>

                <div>
                  <label className="ink-primary block text-xs font-semibold">Email Address</label>
                  <input
                    type="email"
                    {...register("ownerEmail")}
                    placeholder="admin@youracademy.lk"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {errors.ownerEmail && (
                    <p className="apple-text-danger mt-1 text-xs">{errors.ownerEmail.message}</p>
                  )}
                </div>

                <div>
                  <label className="ink-primary block text-xs font-semibold">Password (min 8 chars)</label>
                  <input
                    type="password"
                    {...register("password")}
                    placeholder="••••••••"
                    className="apple-input touch-target mt-1 w-full rounded-2xl px-3.5 text-sm"
                  />
                  {errors.password && (
                    <p className="apple-text-danger mt-1 text-xs">{errors.password.message}</p>
                  )}
                </div>
              </div>
            </div>

            {serverError && (
              <div role="alert" className="apple-notice-danger rounded-2xl px-4 py-3 text-xs font-medium">
                {serverError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link href="/login" className="ink-secondary text-xs font-semibold hover:underline">
                Already registered? Sign in
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="brand-bg touch-target inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition active:scale-95 disabled:opacity-60"
              >
                <Building size={18} color="#ffffff" variant="Bulk" />
                <span>{isSubmitting ? "Creating Centre…" : "Create Education Centre (Free)"}</span>
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

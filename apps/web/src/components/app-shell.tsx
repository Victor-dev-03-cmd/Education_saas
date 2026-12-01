"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthMeDto, Locale } from "@education-os/contracts";
import { LOCALE_LABELS, ROLE_LABELS, t, type TranslationKey } from "@education-os/i18n";
import {
  DEFAULT_BRAND_PRIMARY,
  IconsaxBuilding,
  IconsaxCalendarTick,
  IconsaxCategory,
  IconsaxHome2,
  IconsaxLogout,
  IconsaxMessageText,
  IconsaxNotification,
  IconsaxPeople,
  IconsaxProfileCircle,
  IconsaxSetting2,
  IconsaxShieldTick,
  IconsaxWallet3,
} from "@education-os/ui";
import { apiFetch, ApiRequestError } from "@/lib/api-client";
import { useAppUi } from "@/components/providers";

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const INSTITUTION_MOBILE_NAV: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: IconsaxHome2 },
  { href: "/students", labelKey: "nav.students", icon: IconsaxPeople },
  { href: "/attendance", labelKey: "nav.attendance", icon: IconsaxCalendarTick },
  { href: "/finance", labelKey: "nav.finance", icon: IconsaxWallet3 },
  { href: "/more", labelKey: "nav.more", icon: IconsaxCategory },
];

const PARENT_MOBILE_NAV: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: IconsaxHome2 },
  { href: "/safety", labelKey: "nav.safety", icon: IconsaxShieldTick },
  { href: "/messages", labelKey: "nav.messages", icon: IconsaxMessageText },
  { href: "/alerts", labelKey: "nav.alerts", icon: IconsaxNotification },
  { href: "/profile", labelKey: "nav.profile", icon: IconsaxProfileCircle },
];

const INSTITUTION_SIDEBAR_EXTRA: NavItem[] = [
  { href: "/branches", labelKey: "nav.branches", icon: IconsaxBuilding },
  { href: "/team", labelKey: "nav.team", icon: IconsaxPeople },
  { href: "/safety", labelKey: "nav.safety", icon: IconsaxShieldTick },
  { href: "/settings", labelKey: "nav.settings", icon: IconsaxSetting2 },
];

export function useAuthMe() {
  return useQuery<AuthMeDto, ApiRequestError>({
    queryKey: ["auth", "me"],
    queryFn: () => apiFetch<AuthMeDto>("/api/v1/auth/me"),
    retry: false,
  });
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { locale, setLocale, isOnline, canInstallPwa, triggerInstallPwa } = useAppUi();
  const { data: me, isLoading, error } = useAuthMe();
  const [switching, setSwitching] = React.useState(false);

  React.useEffect(() => {
    if (error && error.status === 401) {
      router.replace("/login");
    }
  }, [error, router]);

  React.useEffect(() => {
    const color = me?.activeInstitution?.primaryColor ?? DEFAULT_BRAND_PRIMARY;
    document.documentElement.style.setProperty("--brand-primary", color);
  }, [me?.activeInstitution?.primaryColor]);

  async function handleSignOut() {
    try {
      await fetch("/api/auth/sign-out", { method: "POST", credentials: "include" });
    } finally {
      queryClient.clear();
      router.replace("/login");
    }
  }

  async function handleSwitchInstitution(institutionId: string) {
    setSwitching(true);
    try {
      await apiFetch("/api/v1/auth/switch-institution", {
        method: "POST",
        body: JSON.stringify({ institutionId }),
      });
      await queryClient.invalidateQueries();
    } finally {
      setSwitching(false);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-8" aria-busy="true">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-14 animate-pulse rounded-2xl bg-slate-200" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (!me) {
    return null;
  }

  const isParent = me.activeRole === "parent_guardian";
  const mobileNav = isParent ? PARENT_MOBILE_NAV : INSTITUTION_MOBILE_NAV;
  const desktopNav = isParent ? PARENT_MOBILE_NAV : [...INSTITUTION_MOBILE_NAV.slice(0, 4), ...INSTITUTION_SIDEBAR_EXTRA];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      {/* Adaptive Desktop Sidebar */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-slate-200 md:bg-white md:px-4 md:py-5"
      >
        <div className="flex items-center gap-3 px-2 pb-5">
          <div className="brand-bg flex h-10 w-10 items-center justify-center rounded-xl font-bold shadow-xs">
            E
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">{t(locale, "app.name")}</div>
            <div className="truncate text-xs text-slate-500">
              {me.activeInstitution?.name ?? t(locale, "app.tagline")}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {desktopNav.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`touch-target flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "brand-bg shadow-xs"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon size={20} />
                <span>{t(locale, item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
          <div className="px-2 text-xs text-slate-500">
            <div className="font-semibold text-slate-800">{me.user.name}</div>
            <div>{me.activeRole ? ROLE_LABELS[me.activeRole][locale] : "No role"}</div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="touch-target flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
          >
            <IconsaxLogout size={18} />
            <span>{t(locale, "auth.signOut")}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-1 flex-col">
        {/* Offline Banner */}
        {!isOnline && (
          <div
            role="status"
            className="bg-amber-600 px-4 py-2 text-center text-xs font-medium text-white"
          >
            {t(locale, "app.offlineBanner")}
          </div>
        )}

        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="brand-bg inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold md:hidden">
                  E
                </span>
                <span className="truncate text-sm font-bold text-slate-900">
                  {me.activeInstitution?.name ?? t(locale, "app.name")}
                </span>
                {me.user.isDemoAccount && (
                  <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 sm:inline-block">
                    {t(locale, "app.demoBadge")}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                <span>{me.activeRole ? ROLE_LABELS[me.activeRole][locale] : ""}</span>
                <span>•</span>
                <span>{me.activeInstitution?.currency ?? "LKR"}</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`h-2 w-2 rounded-full ${isOnline ? "bg-emerald-500" : "bg-amber-500"}`}
                  />
                  {isOnline ? t(locale, "app.onlineStatus") : "Offline"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {me.memberships.length > 1 && (
                <select
                  aria-label={t(locale, "dashboard.switchInstitution")}
                  disabled={switching}
                  value={me.activeInstitution?.id ?? ""}
                  onChange={(e) => handleSwitchInstitution(e.target.value)}
                  className="touch-target max-w-[140px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
                >
                  {me.memberships.map((m) => (
                    <option key={m.membershipId} value={m.institutionId}>
                      {m.institutionName}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Language"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="touch-target rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
              >
                {(["en", "ta", "si"] as Locale[]).map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_LABELS[code]}
                  </option>
                ))}
              </select>

              {canInstallPwa && (
                <button
                  type="button"
                  onClick={() => void triggerInstallPwa()}
                  className="brand-bg touch-target hidden rounded-lg px-3 text-xs font-semibold sm:inline-flex sm:items-center"
                >
                  {t(locale, "app.installPwa")}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Content (bottom padding reserves space for mobile nav bar) */}
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-24 md:px-6 md:pb-10">
          {children}
        </main>

        {/* Mobile Role-Specific Bottom Navigation */}
        <nav
          aria-label="Mobile bottom navigation"
          className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs md:hidden"
        >
          <div className="grid grid-cols-5">
            {mobileNav.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`touch-target flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium ${
                    active ? "brand-text font-semibold" : "text-slate-600"
                  }`}
                >
                  <Icon size={21} />
                  <span className="truncate">{t(locale, item.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

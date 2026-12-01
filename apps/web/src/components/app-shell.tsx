"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthMeDto, Locale } from "@education-os/contracts";
import { LOCALE_LABELS, ROLE_LABELS, t, type TranslationKey } from "@education-os/i18n";
import {
  Building,
  CalendarTick,
  Category,
  DEFAULT_BRAND_PRIMARY,
  Global,
  Home2,
  Logout,
  MagicStar,
  MessageText,
  Moon,
  Notification,
  People,
  ProfileCircle,
  Setting2,
  ShieldTick,
  Sun1,
  Wallet3,
  type AppearanceMode,
} from "@education-os/ui";
import { apiFetch, ApiRequestError } from "@/lib/api-client";
import { useAppUi } from "@/components/providers";

type IconsaxComponent = React.ComponentType<{
  size?: number | string;
  color?: string;
  variant?: "Linear" | "Outline" | "Broken" | "Bold" | "Bulk" | "TwoTone";
  className?: string;
}>;

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: IconsaxComponent;
}

const INSTITUTION_MOBILE_NAV: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: Home2 },
  { href: "/students", labelKey: "nav.students", icon: People },
  { href: "/attendance", labelKey: "nav.attendance", icon: CalendarTick },
  { href: "/finance", labelKey: "nav.finance", icon: Wallet3 },
  { href: "/more", labelKey: "nav.more", icon: Category },
];

const PARENT_MOBILE_NAV: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: Home2 },
  { href: "/safety", labelKey: "nav.safety", icon: ShieldTick },
  { href: "/messages", labelKey: "nav.messages", icon: MessageText },
  { href: "/alerts", labelKey: "nav.alerts", icon: Notification },
  { href: "/profile", labelKey: "nav.profile", icon: ProfileCircle },
];

const INSTITUTION_SIDEBAR_EXTRA: NavItem[] = [
  { href: "/branches", labelKey: "nav.branches", icon: Building },
  { href: "/team", labelKey: "nav.team", icon: People },
  { href: "/safety", labelKey: "nav.safety", icon: ShieldTick },
  { href: "/settings", labelKey: "nav.settings", icon: Setting2 },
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
  const {
    locale,
    setLocale,
    appearance,
    setAppearance,
    applyBrandColor,
    isOnline,
    canInstallPwa,
    triggerInstallPwa,
  } = useAppUi();
  const { data: me, isLoading, error } = useAuthMe();
  const [switching, setSwitching] = React.useState(false);

  React.useEffect(() => {
    if (error && error.status === 401) {
      router.replace("/login");
    }
  }, [error, router]);

  React.useEffect(() => {
    applyBrandColor(me?.activeInstitution?.primaryColor ?? DEFAULT_BRAND_PRIMARY);
  }, [me?.activeInstitution?.primaryColor, applyBrandColor]);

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

  function cycleAppearance() {
    const order: AppearanceMode[] = ["tinted", "light", "dark"];
    const next = order[(order.indexOf(appearance) + 1) % order.length] ?? "tinted";
    setAppearance(next);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen p-4 md:p-8" aria-busy="true">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="apple-card h-16 animate-pulse rounded-3xl" />
          <div className="apple-card h-44 animate-pulse rounded-3xl" />
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="apple-card h-28 animate-pulse rounded-3xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!me) {
    return null;
  }

  const isParent = me.activeRole === "parent_guardian";
  const mobileNav = isParent ? PARENT_MOBILE_NAV : INSTITUTION_MOBILE_NAV;
  const desktopNav = isParent
    ? PARENT_MOBILE_NAV
    : [...INSTITUTION_MOBILE_NAV.slice(0, 4), ...INSTITUTION_SIDEBAR_EXTRA];

  const initials = me.user.name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen md:flex">
      {/* macOS-style Frosted Desktop Sidebar */}
      <aside
        aria-label="Primary sidebar navigation"
        className="apple-glass hidden border-r md:sticky md:top-0 md:flex md:h-screen md:w-[272px] md:shrink-0 md:flex-col md:px-4 md:pt-5 md:pb-16"
      >
        <div className="flex items-center gap-3 px-2 pb-6">
          <div className="brand-bg flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-bold">
            E
          </div>
          <div className="min-w-0">
            <div className="font-display ink-primary truncate text-[15px] font-semibold">
              {t(locale, "app.name")}
            </div>
            <div className="ink-secondary truncate text-xs">
              {me.activeInstitution?.name ?? t(locale, "app.tagline")}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {desktopNav.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`touch-target flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] font-medium transition-all ${
                  active
                    ? "brand-bg font-semibold"
                    : "ink-secondary hover:bg-black/[0.04] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon
                  size={20}
                  color="currentColor"
                  variant={active ? "Bulk" : "Linear"}
                />
                <span>{t(locale, item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-hairline mt-4 space-y-3 border-t pt-4">
          <div className="surface-elevated flex items-center gap-3 rounded-2xl p-2.5">
            <div className="brand-tint flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="ink-primary truncate text-xs font-semibold">{me.user.name}</div>
              <div className="ink-secondary truncate text-[11px]">
                {me.activeRole ? ROLE_LABELS[me.activeRole][locale] : "No role"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="touch-target flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10"
          >
            <Logout size={18} color="currentColor" variant="Bulk" />
            <span>{t(locale, "auth.signOut")}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {!isOnline && (
          <div
            role="status"
            className="bg-amber-600 px-4 py-2 text-center text-xs font-medium text-white"
          >
            {t(locale, "app.offlineBanner")}
          </div>
        )}

        {/* Frosted Apple Top Context Bar */}
        <header className="apple-glass sticky top-0 z-30 border-b">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-7">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <span className="brand-bg inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold md:hidden">
                  E
                </span>
                <span className="font-display ink-primary truncate text-[15px] font-semibold">
                  {me.activeInstitution?.name ?? t(locale, "app.name")}
                </span>
                {me.user.isDemoAccount && (
                  <span className="apple-pill-demo hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex">
                    {t(locale, "app.demoBadge")}
                  </span>
                )}
              </div>
              <div className="ink-secondary mt-0.5 flex items-center gap-2 text-xs">
                <span>{me.activeRole ? ROLE_LABELS[me.activeRole][locale] : ""}</span>
                <span>•</span>
                <span className="font-mono-code text-[11px]">
                  {me.activeInstitution?.currency ?? "LKR"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isOnline
                        ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                        : "bg-amber-500"
                    }`}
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
                  className="apple-input touch-target max-w-[145px] rounded-full px-3 text-xs font-medium"
                >
                  {me.memberships.map((m) => (
                    <option key={m.membershipId} value={m.institutionId}>
                      {m.institutionName}
                    </option>
                  ))}
                </select>
              )}

              {/* Quick Appearance Switcher (Tinted / Light / Space Dark) */}
              <button
                type="button"
                onClick={cycleAppearance}
                aria-label={`Switch theme appearance (current: ${appearance})`}
                title={`Appearance: ${appearance}`}
                className="apple-input touch-target inline-flex items-center justify-center rounded-full px-3 text-xs font-medium"
              >
                {appearance === "dark" ? (
                  <Moon size={18} color="currentColor" variant="Bulk" />
                ) : appearance === "light" ? (
                  <Sun1 size={18} color="currentColor" variant="Bulk" />
                ) : (
                  <MagicStar size={18} color="currentColor" variant="Bulk" />
                )}
              </button>

              {/* Language Pill */}
              <div className="apple-input touch-target inline-flex items-center gap-1.5 rounded-full px-2.5">
                <Global size={16} color="currentColor" variant="Linear" className="ink-secondary shrink-0" />
                <select
                  aria-label="Language"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                  className="bg-transparent pr-1 text-xs font-semibold outline-none"
                >
                  {(["en", "ta", "si"] as Locale[]).map((code) => (
                    <option key={code} value={code} className="text-slate-900">
                      {LOCALE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>

              {canInstallPwa && (
                <button
                  type="button"
                  onClick={() => void triggerInstallPwa()}
                  className="brand-bg touch-target hidden rounded-full px-4 text-xs font-semibold sm:inline-flex sm:items-center"
                >
                  {t(locale, "app.installPwa")}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Content (extra bottom clearance for floating glass dock on mobile) */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 md:px-7 md:pt-7 md:pb-12">
          {children}
        </main>

        {/* Modern iOS Floating Liquid-Glass Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile bottom navigation"
          className="safe-bottom-dock fixed inset-x-3 z-40 mx-auto max-w-md md:hidden"
        >
          <div className="apple-floating-dock grid grid-cols-5 items-stretch gap-1 rounded-[28px] p-1.5">
            {mobileNav.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-[54px] w-full flex-col items-center justify-center gap-1 rounded-[22px] px-1 text-center transition-all duration-200 active:scale-95 ${
                    active
                      ? "brand-tint font-semibold"
                      : "ink-secondary font-medium hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center">
                    <Icon
                      size={21}
                      color="currentColor"
                      variant={active ? "Bulk" : "Linear"}
                    />
                  </span>
                  <span className="w-full truncate text-[10px] leading-none">
                    {t(locale, item.labelKey)}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

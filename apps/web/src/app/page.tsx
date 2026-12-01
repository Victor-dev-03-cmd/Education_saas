"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { DashboardPayloadDto } from "@education-os/contracts";
import {
  formatColomboDateTime,
  JOURNEY_STATE_LABELS,
  ROLE_LABELS,
  t,
  type TranslationKey,
} from "@education-os/i18n";
import {
  ArrowRight2,
  Building,
  CalendarTick,
  ColorSwatch,
  People,
  ScanBarcode,
  Setting2,
  ShieldTick,
  TrendUp,
  UserAdd,
  Verify,
  Wallet3,
  Warning2,
} from "@education-os/ui";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch } from "@/lib/api-client";

export default function HomeDashboardPage() {
  return (
    <AppShell>
      <DashboardContent />
    </AppShell>
  );
}

function getCardIcon(cardId: string) {
  switch (cardId) {
    case "students":
    case "linked":
      return People;
    case "branches":
    case "insts":
      return Building;
    case "fees":
      return Wallet3;
    case "safe":
    case "gps":
      return ShieldTick;
    default:
      return TrendUp;
  }
}

function getActionIcon(actionId: string) {
  switch (actionId) {
    case "branches":
      return Building;
    case "team":
      return People;
    case "settings":
      return ColorSwatch;
    case "admissions":
      return UserAdd;
    case "attendance":
      return ScanBarcode;
    case "finance":
    case "fees":
      return Wallet3;
    case "safety":
      return ShieldTick;
    default:
      return Setting2;
  }
}

function getStudentAvatar(studentName: string): string {
  if (studentName.toLowerCase().includes("minuli") || studentName.toLowerCase().includes("yashini")) {
    return "/images/student-minuli.jpg";
  }
  return "/images/student-aarav.jpg";
}

function DashboardContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const [colomboTime, setColomboTime] = React.useState<string>("");

  React.useEffect(() => {
    const updateClock = () => {
      setColomboTime(
        new Intl.DateTimeFormat("en-LK", {
          timeZone: "Asia/Colombo",
          hour: "2-digit",
          minute: "2-digit",
          weekday: "short",
          day: "numeric",
          month: "short",
        }).format(new Date()),
      );
    };
    updateClock();
    const id = setInterval(updateClock, 30_000);
    return () => clearInterval(id);
  }, []);

  const { data, isLoading, error, refetch } = useQuery<DashboardPayloadDto>({
    queryKey: ["dashboard", me?.activeInstitution?.id],
    queryFn: () => apiFetch<DashboardPayloadDto>("/api/v1/dashboard"),
    enabled: Boolean(me?.activeInstitution?.id),
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="apple-card h-48 animate-pulse rounded-3xl" />
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="apple-card h-28 animate-pulse rounded-3xl" />
          ))}
        </div>
        <div className="apple-card h-56 animate-pulse rounded-3xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="apple-card rounded-3xl border-rose-300/60 p-6 text-sm text-rose-700">
        <p className="font-semibold">Unable to load dashboard right now.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="brand-bg touch-target mt-3 rounded-full px-5 py-2 text-xs font-semibold"
        >
          {t(locale, "common.errorRetry")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Apple Keynote Hero Banner */}
      <section className="relative overflow-hidden rounded-[28px] shadow-[0_18px_40px_-14px_rgba(0,113,227,0.22)]">
        <img
          src="/images/campus-hero.jpg"
          alt="Modern Sri Lankan EducationOS academy campus"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/45 to-black/20" />

        <div className="relative flex min-h-[248px] flex-col justify-between gap-5 p-5 text-white sm:min-h-[236px] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/18 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
              <CalendarTick size={14} color="#ffffff" variant="Bulk" />
              <span>{data.academicYearLabel ?? "2026 Academic Year"}</span>
            </div>
            {colomboTime && (
              <span className="rounded-full bg-black/40 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-md">
                {colomboTime} • Asia/Colombo
              </span>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white/85">
                {t(locale, "dashboard.welcome")} • {ROLE_LABELS[data.roleCode][locale]}
              </p>
              <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {me?.user.name}
              </h1>
              <p className="mt-1 text-xs text-white/85">
                {data.institutionName}
                {data.branchName ? ` — ${data.branchName}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/settings"
                className="touch-target inline-flex items-center gap-1.5 rounded-full bg-white/22 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/32"
              >
                <ColorSwatch size={16} color="#ffffff" variant="Bulk" />
                <span>Theme Studio</span>
              </Link>
              <Link
                href="/safety"
                className="brand-bg touch-target inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition hover:opacity-95"
              >
                <ShieldTick size={16} color="#ffffff" variant="Bulk" />
                <span>{t(locale, "action.checkSafety")}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bento KPI Metrics */}
      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {data.cards.map((card) => {
          const Icon = getCardIcon(card.id);
          return (
            <div
              key={card.id}
              className="apple-card apple-card-interactive flex flex-col justify-between rounded-[24px] p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="ink-secondary text-xs font-medium">
                  {t(locale, card.labelKey as TranslationKey)}
                </span>
                <span className="brand-tint flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
                  <Icon size={19} color="currentColor" variant="Bulk" />
                </span>
              </div>
              <div className="mt-4">
                <div className="font-display ink-primary tabular-nums text-2xl font-bold tracking-tight">
                  {card.value}
                </div>
                {card.sublabel && (
                  <div className="ink-muted mt-1 text-[11px] font-medium">{card.sublabel}</div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Advanced Bento Grid: Student Safety Spotlight + Campus Visual Pulse */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Student Safety & Verified Check-In Card */}
        <section className="apple-card rounded-[26px] p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="brand-tint flex h-9 w-9 items-center justify-center rounded-2xl">
                <ShieldTick size={20} color="currentColor" variant="Bulk" />
              </span>
              <div>
                <h2 className="font-display ink-primary text-[15px] font-semibold">
                  {t(locale, "dashboard.safetySummary")}
                </h2>
                <p className="ink-secondary text-xs">
                  Verified gate & teacher check-ins • Sri Lanka Safeguarding
                </p>
              </div>
            </div>
            <Link
              href="/safety"
              className="brand-text inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              <span>{t(locale, "action.checkSafety")}</span>
              <ArrowRight2 size={14} color="currentColor" variant="Linear" />
            </Link>
          </div>

          <div className="apple-notice-amber mt-4 rounded-2xl p-3 text-xs font-medium">
            <div className="flex items-start gap-2">
              <Warning2 size={16} color="currentColor" variant="Bulk" className="mt-0.5 shrink-0" />
              <span>{t(locale, "dashboard.safetyDisclaimer")}</span>
            </div>
          </div>

          {data.roleCode === "platform_super_admin" ? (
            <p className="ink-secondary mt-4 text-xs">
              {t(locale, "safety.gpsDeniedPlatformAdmin")}
            </p>
          ) : data.safetySnapshot.length === 0 ? (
            <p className="ink-secondary mt-4 text-xs">No active student journey sessions today.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.safetySnapshot.map((s) => (
                <li
                  key={s.studentId}
                  className="surface-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={getStudentAvatar(s.studentName)}
                      alt={s.studentName}
                      className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-2 ring-white/80"
                    />
                    <div className="min-w-0">
                      <div className="ink-primary truncate text-sm font-semibold">
                        {s.studentName}
                      </div>
                      <div className="ink-secondary text-xs">{s.locationFreshnessNote}</div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="apple-pill-emerald inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold">
                      <Verify size={14} color="currentColor" variant="Bulk" />
                      {JOURNEY_STATE_LABELS[s.journeyState][locale]}
                    </span>
                    {s.lastVerifiedEventAt && (
                      <div className="ink-muted mt-1 text-[11px]">
                        {formatColomboDateTime(s.lastVerifiedEventAt, locale)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Featured Student Roster Preview Strip */}
          {data.roleCode !== "parent_guardian" && data.roleCode !== "platform_super_admin" && (
            <div className="border-hairline mt-4 flex items-center justify-between border-t pt-4">
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2.5">
                  <img
                    src="/images/student-aarav.jpg"
                    alt="Aarav Subramaniam"
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[var(--surface-card)]"
                  />
                  <img
                    src="/images/student-minuli.jpg"
                    alt="Minuli Bandara"
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[var(--surface-card)]"
                  />
                </div>
                <div>
                  <div className="ink-primary text-xs font-semibold">Enrolled Scholars (Demo)</div>
                  <div className="ink-secondary text-[11px]">
                    Aarav Subramaniam • Minuli Bandara
                  </div>
                </div>
              </div>
              <Link
                href="/students"
                className="brand-tint rounded-full px-3 py-1 text-[11px] font-semibold"
              >
                EDU-03
              </Link>
            </div>
          )}
        </section>

        {/* Right Bento Card: Apple-Style Safety Visual + Operations Ring */}
        <section className="apple-card flex flex-col justify-between rounded-[26px] p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display ink-primary text-[15px] font-semibold">
                Operations & Safety Pulse
              </h2>
              <p className="ink-secondary text-xs">Real-time tenant health & LKR readiness</p>
            </div>
            <img
              src="/images/safety-shield.jpg"
              alt="EducationOS Student Safety Shield"
              className="h-14 w-14 rounded-2xl object-cover shadow-xs"
            />
          </div>

          {/* Apple-Health-Style Lightweight SVG Progress Rings */}
          <div className="my-5 grid grid-cols-2 gap-3">
            <div className="surface-elevated flex flex-col items-center rounded-2xl p-3.5 text-center">
              <svg viewBox="0 0 80 80" className="h-16 w-16" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r="31"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="opacity-15"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="31"
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray="195"
                  strokeDashoffset="24"
                  transform="rotate(-90 40 40)"
                />
                <text
                  x="40"
                  y="44"
                  textAnchor="middle"
                  className="fill-[var(--ink-primary)] text-[14px] font-bold"
                >
                  100%
                </text>
              </svg>
              <span className="ink-primary mt-2 text-xs font-semibold">RLS Isolation</span>
              <span className="ink-muted text-[11px]">PostgreSQL Active</span>
            </div>

            <div className="surface-elevated flex flex-col items-center rounded-2xl p-3.5 text-center">
              <svg viewBox="0 0 80 80" className="h-16 w-16" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r="31"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="opacity-15"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="31"
                  fill="none"
                  stroke="#248A3D"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray="195"
                  strokeDashoffset="39"
                  transform="rotate(-90 40 40)"
                />
                <text
                  x="40"
                  y="44"
                  textAnchor="middle"
                  className="fill-[var(--ink-primary)] text-[14px] font-bold"
                >
                  LKR
                </text>
              </svg>
              <span className="ink-primary mt-2 text-xs font-semibold">Double-Entry</span>
              <span className="ink-muted text-[11px]">Balanced Ledger</span>
            </div>
          </div>

          <div className="surface-elevated flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
            <span className="ink-secondary font-medium">PWA Offline Shell</span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <Verify size={14} color="currentColor" variant="Bulk" />
              Ready
            </span>
          </div>
        </section>
      </div>

      {/* Quick Actions Launcher */}
      <section className="apple-card rounded-[26px] p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display ink-primary text-[15px] font-semibold">
            {t(locale, "dashboard.quickActions")}
          </h2>
          <span className="ink-muted text-xs">Tap to open</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {data.quickActions.map((act) => {
            const Icon = getActionIcon(act.id);
            return (
              <Link
                key={act.id}
                href={act.href}
                className={`touch-target group flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                  act.available
                    ? "surface-elevated border-hairline hover:border-[var(--brand-primary)]"
                    : "border-dashed border-hairline opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      act.available ? "brand-tint" : "bg-black/5 ink-secondary"
                    }`}
                  >
                    <Icon size={18} color="currentColor" variant="Bulk" />
                  </span>
                  {!act.available && act.phaseTag ? (
                    <span className="rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-semibold ink-secondary">
                      {act.phaseTag}
                    </span>
                  ) : (
                    <ArrowRight2
                      size={15}
                      color="currentColor"
                      variant="Linear"
                      className="ink-muted transition-transform group-hover:translate-x-0.5"
                    />
                  )}
                </div>
                <span className="ink-primary mt-3 text-xs font-semibold">
                  {t(locale, act.labelKey as TranslationKey)}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Audit Activity */}
      <section className="apple-card rounded-[26px] p-5">
        <h2 className="font-display ink-primary text-[15px] font-semibold">
          {t(locale, "dashboard.recentActivity")}
        </h2>
        {data.recentAudit.length === 0 ? (
          <p className="ink-secondary mt-2 text-xs">No recent activity recorded.</p>
        ) : (
          <ul className="divide-hairline mt-3 divide-y">
            {data.recentAudit.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between py-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />
                  <span className="font-mono-code ink-primary font-medium">{entry.action}</span>
                </div>
                <span className="ink-muted">
                  {formatColomboDateTime(entry.createdAt, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

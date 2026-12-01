"use client";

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
import { IconsaxShieldTick, IconsaxWarning2 } from "@education-os/ui";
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

function DashboardContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const { data, isLoading, error, refetch } = useQuery<DashboardPayloadDto>({
    queryKey: ["dashboard", me?.activeInstitution?.id],
    queryFn: () => apiFetch<DashboardPayloadDto>("/api/v1/dashboard"),
    enabled: Boolean(me?.activeInstitution?.id),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        <p className="font-semibold">Unable to load dashboard right now.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="touch-target mt-3 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white"
        >
          {t(locale, "common.errorRetry")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Greeting Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {t(locale, "dashboard.welcome")} • {ROLE_LABELS[data.roleCode][locale]}
            </p>
            <h1 className="mt-0.5 text-lg font-bold text-slate-900">{me?.user.name}</h1>
          </div>
          {data.academicYearLabel && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {data.academicYearLabel}
            </span>
          )}
        </div>
        {data.branchName && (
          <p className="mt-2 text-xs text-slate-600">
            {data.institutionName} — <strong>{data.branchName}</strong> ({data.timezone})
          </p>
        )}
      </section>

      {/* Compact KPI Cards */}
      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {data.cards.map((card) => (
          <div
            key={card.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="text-xs font-medium text-slate-500">
              {t(locale, card.labelKey as TranslationKey)}
            </div>
            <div className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
              {card.value}
            </div>
            {card.sublabel && (
              <div className="mt-1 text-[11px] text-slate-500">{card.sublabel}</div>
            )}
          </div>
        ))}
      </section>

      {/* Quick Actions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">{t(locale, "dashboard.quickActions")}</h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {data.quickActions.map((act) => (
            <Link
              key={act.id}
              href={act.href}
              className={`touch-target flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                act.available
                  ? "border-slate-200 bg-slate-50 hover:border-teal-600 hover:bg-teal-50/40"
                  : "border-dashed border-slate-200 bg-slate-50/60 text-slate-500"
              }`}
            >
              <span className="text-xs font-semibold text-slate-900">
                {t(locale, act.labelKey as TranslationKey)}
              </span>
              {!act.available && act.phaseTag && (
                <span className="mt-2 inline-block w-fit rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {t(locale, "action.comingSoon")} • {act.phaseTag}
                </span>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* Student Safety Snapshot (Honest Web Boundaries) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IconsaxShieldTick size={18} className="brand-text" />
            <h2 className="text-sm font-bold text-slate-900">
              {t(locale, "dashboard.safetySummary")}
            </h2>
          </div>
          <Link href="/safety" className="brand-text text-xs font-semibold">
            {t(locale, "action.checkSafety")} →
          </Link>
        </div>

        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <IconsaxWarning2 size={16} className="mt-0.5 shrink-0" />
            <span>{t(locale, "dashboard.safetyDisclaimer")}</span>
          </div>
        </div>

        {data.roleCode === "platform_super_admin" ? (
          <p className="mt-3 text-xs text-slate-600">
            {t(locale, "safety.gpsDeniedPlatformAdmin")}
          </p>
        ) : data.safetySnapshot.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No active student journey sessions today.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {data.safetySnapshot.map((s) => (
              <li key={s.studentId} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {s.studentName}
                  </div>
                  <div className="text-xs text-slate-500">{s.locationFreshnessNote}</div>
                </div>
                <div className="shrink-0 text-right">
                  <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    {JOURNEY_STATE_LABELS[s.journeyState][locale]}
                  </span>
                  {s.lastVerifiedEventAt && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {formatColomboDateTime(s.lastVerifiedEventAt, locale)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent Audit Activity */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">{t(locale, "dashboard.recentActivity")}</h2>
        {data.recentAudit.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No recent activity recorded.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {data.recentAudit.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between py-2 text-xs">
                <span className="font-medium text-slate-800">{entry.action}</span>
                <span className="text-slate-500">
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

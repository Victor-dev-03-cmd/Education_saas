"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { DashboardPayloadDto } from "@education-os/contracts";
import { JOURNEY_STATE_LABELS, t } from "@education-os/i18n";
import { IconsaxLocation, IconsaxShieldTick, IconsaxWarning2 } from "@education-os/ui";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

export default function SafetyPage() {
  return (
    <AppShell>
      <SafetyContent />
    </AppShell>
  );
}

function SafetyContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const [probeResult, setProbeResult] = React.useState<string | null>(null);
  const [probeTone, setProbeTone] = React.useState<"info" | "error">("info");

  const { data: dash } = useQuery<DashboardPayloadDto>({
    queryKey: ["dashboard", me?.activeInstitution?.id],
    queryFn: () => apiFetch<DashboardPayloadDto>("/api/v1/dashboard"),
    enabled: Boolean(me?.activeInstitution?.id),
  });

  async function inspectStudentLocation(studentId: string) {
    setProbeResult(null);
    try {
      const res = await apiFetch<{ status: string; disclaimer: string }>(
        `/api/v1/safety/students/${studentId}/latest`,
      );
      setProbeTone("info");
      setProbeResult(`${res.status.toUpperCase()}: ${res.disclaimer}`);
    } catch (err) {
      setProbeTone("error");
      setProbeResult(
        err instanceof ApiRequestError
          ? `Blocked (${err.status} ${err.code}): ${err.message}`
          : "Access denied",
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <IconsaxShieldTick size={22} className="brand-text" />
        <h1 className="text-lg font-bold text-slate-900">{t(locale, "safety.title")}</h1>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2">
          <IconsaxWarning2 size={18} className="mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Honest Web PWA & Child-Safeguarding Boundary</p>
            <p>{t(locale, "dashboard.safetyDisclaimer")}</p>
            <p>
              Full guardian-authorized location requests, custody lock controls, and future React
              Native + Expo companion telemetry are scheduled in EDU-05 and EDU-12.
            </p>
          </div>
        </div>
      </div>

      {me?.activeRole === "platform_super_admin" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {t(locale, "safety.gpsDeniedPlatformAdmin")}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Verified Journey Status</h2>
        {(dash?.safetySnapshot ?? []).length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No visible student journeys for your current role.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {(dash?.safetySnapshot ?? []).map((item) => (
              <li
                key={item.studentId}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{item.studentName}</div>
                  <div className="text-xs text-slate-500">{item.locationFreshnessNote}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    {JOURNEY_STATE_LABELS[item.journeyState][locale]}
                  </span>
                  <button
                    type="button"
                    onClick={() => void inspectStudentLocation(item.studentId)}
                    className="touch-target inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <IconsaxLocation size={15} />
                    <span>Check Location</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {probeResult && (
          <div
            role="status"
            className={`mt-3 rounded-xl border p-3 text-xs font-medium ${
              probeTone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-teal-200 bg-teal-50 text-teal-900"
            }`}
          >
            {probeResult}
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { DashboardPayloadDto } from "@education-os/contracts";
import { JOURNEY_STATE_LABELS, t } from "@education-os/i18n";
import { Location, ShieldTick, Verify, Warning2 } from "@education-os/ui";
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
    <div className="space-y-5">
      {/* Safety Hero Card */}
      <section className="apple-card flex flex-col items-start justify-between gap-4 rounded-[28px] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <img
            src="/images/safety-shield.jpg"
            alt="Student Safety Protection"
            className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-xs"
          />
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold brand-text">
              <ShieldTick size={16} color="currentColor" variant="Bulk" />
              <span>Child-Safeguarding Engine</span>
            </div>
            <h1 className="font-display ink-primary mt-0.5 text-xl font-bold">
              {t(locale, "safety.title")}
            </h1>
            <p className="ink-secondary mt-0.5 text-xs">
              Verified arrival events separated strictly from estimated foreground GPS.
            </p>
          </div>
        </div>
      </section>

      <div className="rounded-3xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <Warning2 size={18} color="currentColor" variant="Bulk" className="mt-0.5 shrink-0" />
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
        <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-semibold text-rose-700">
          {t(locale, "safety.gpsDeniedPlatformAdmin")}
        </div>
      )}

      <section className="apple-card rounded-[26px] p-5">
        <h2 className="font-display ink-primary text-[15px] font-semibold">
          Verified Journey Status
        </h2>
        {(dash?.safetySnapshot ?? []).length === 0 ? (
          <p className="ink-secondary mt-2 text-xs">
            No visible student journeys for your current role.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {(dash?.safetySnapshot ?? []).map((item) => (
              <li
                key={item.studentId}
                className="surface-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={
                      item.studentName.toLowerCase().includes("minuli")
                        ? "/images/student-minuli.jpg"
                        : "/images/student-aarav.jpg"
                    }
                    alt={item.studentName}
                    className="h-12 w-12 rounded-2xl object-cover ring-2 ring-white/80"
                  />
                  <div>
                    <div className="ink-primary text-sm font-semibold">{item.studentName}</div>
                    <div className="ink-secondary text-xs">{item.locationFreshnessNote}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <Verify size={14} color="currentColor" variant="Bulk" />
                    {JOURNEY_STATE_LABELS[item.journeyState][locale]}
                  </span>
                  <button
                    type="button"
                    onClick={() => void inspectStudentLocation(item.studentId)}
                    className="apple-input touch-target inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:border-[var(--brand-primary)]"
                  >
                    <Location size={15} color="currentColor" variant="Bulk" />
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
            className={`mt-4 rounded-2xl border p-3.5 text-xs font-medium ${
              probeTone === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-700"
                : "border-[var(--brand-primary)]/30 brand-tint"
            }`}
          >
            {probeResult}
          </div>
        )}
      </section>
    </div>
  );
}

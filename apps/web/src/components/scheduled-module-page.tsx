"use client";

import Link from "next/link";
import { AppShell } from "@/components/app-shell";

export function ScheduledModulePage({
  title,
  phase,
  summary,
}: {
  title: string;
  phase: string;
  summary: string;
}) {
  return (
    <AppShell>
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center shadow-xs">
        <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
          Scheduled Roadmap Milestone • {phase}
        </span>
        <h1 className="mt-3 text-lg font-bold text-slate-900">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{summary}</p>
        <p className="mt-2 text-xs text-slate-500">
          Database tables and tenant RLS policies for this module are already provisioned in
          PostgreSQL; interactive workflows activate in {phase}.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link
            href="/"
            className="brand-bg touch-target inline-flex items-center rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/branches"
            className="touch-target inline-flex items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800"
          >
            Open Branches (Live)
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

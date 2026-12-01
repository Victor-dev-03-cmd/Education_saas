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
      <div className="apple-card rounded-[28px] p-7 text-center">
        <span className="font-mono-code brand-tint inline-block rounded-full px-3.5 py-1 text-xs font-bold">
          Scheduled Roadmap Milestone • {phase}
        </span>
        <h1 className="font-display ink-primary mt-4 text-xl font-bold">{title}</h1>
        <p className="ink-secondary mx-auto mt-2 max-w-md text-sm">{summary}</p>
        <p className="ink-muted mt-2 text-xs">
          PostgreSQL tables and Row-Level Security policies for this module are already provisioned;
          interactive workflows activate in {phase}.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link
            href="/"
            className="brand-bg touch-target inline-flex items-center rounded-full px-5 py-2 text-xs font-semibold"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/settings"
            className="apple-input touch-target inline-flex items-center rounded-full px-5 py-2 text-xs font-semibold"
          >
            Open Theme Studio
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

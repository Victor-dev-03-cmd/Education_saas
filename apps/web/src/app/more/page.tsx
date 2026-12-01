"use client";

import Link from "next/link";
import { t } from "@education-os/i18n";
import { AppShell } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";

const ACTIVE_LINKS = [
  { href: "/branches", title: "Branches", desc: "Manage campuses & tuition centres (EDU-01)" },
  { href: "/team", title: "Team & Roles", desc: "Assign staff & guardian roles (EDU-01)" },
  { href: "/safety", title: "Student Safety", desc: "Verified journeys & safeguarding guard" },
  { href: "/settings", title: "Institution Settings", desc: "Profile, branding color & sessions" },
  { href: "/profile", title: "My Profile", desc: "Account, security & sign out" },
];

const UPCOMING_MODULES = [
  { name: "Student Admissions & QR IDs", phase: "EDU-03" },
  { name: "Offline QR Attendance", phase: "EDU-04" },
  { name: "Double-Entry Accounting", phase: "EDU-07" },
  { name: "Notifications & Web Push", phase: "EDU-09" },
  { name: "Academic Management", phase: "EDU-10" },
  { name: "AI Voice Receptionist (EN/TA/SI)", phase: "EDU-11" },
];

export default function MorePage() {
  const { locale } = useAppUi();
  return (
    <AppShell>
      <div className="space-y-5">
        <h1 className="text-lg font-bold text-slate-900">{t(locale, "nav.more")}</h1>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ACTIVE_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="touch-target rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-teal-600"
            >
              <div className="text-sm font-bold text-slate-900">{item.title}</div>
              <div className="mt-0.5 text-xs text-slate-500">{item.desc}</div>
            </Link>
          ))}
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Roadmap Modules (Unavailable in Current Phase)
          </h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {UPCOMING_MODULES.map((m) => (
              <li key={m.phase} className="flex items-center justify-between py-2.5 text-xs">
                <span className="font-medium text-slate-700">{m.name}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                  {m.phase}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}

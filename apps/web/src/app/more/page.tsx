"use client";

import Link from "next/link";
import { t } from "@education-os/i18n";
import {
  ArrowRight2,
  Building,
  ColorSwatch,
  People,
  ProfileCircle,
  ShieldTick,
} from "@education-os/ui";
import { AppShell } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";

const ACTIVE_LINKS = [
  { href: "/branches", title: "Branches", desc: "Manage campuses & tuition centres", icon: Building },
  { href: "/team", title: "Team & Roles", desc: "Assign staff & guardian permissions", icon: People },
  { href: "/safety", title: "Student Safety", desc: "Verified journeys & safeguarding", icon: ShieldTick },
  { href: "/settings", title: "Theme & Settings Studio", desc: "Apple colors, dark mode & sessions", icon: ColorSwatch },
  { href: "/profile", title: "My Profile", desc: "Account details & sign out", icon: ProfileCircle },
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
        <h1 className="font-display ink-primary text-2xl font-bold">{t(locale, "nav.more")}</h1>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ACTIVE_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="apple-card apple-card-interactive touch-target flex items-center justify-between gap-3 rounded-[24px] p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="brand-tint flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                    <Icon size={21} color="currentColor" variant="Bulk" />
                  </span>
                  <div>
                    <div className="ink-primary text-sm font-bold">{item.title}</div>
                    <div className="ink-secondary text-xs">{item.desc}</div>
                  </div>
                </div>
                <ArrowRight2 size={16} color="currentColor" variant="Linear" className="ink-muted" />
              </Link>
            );
          })}
        </div>

        <section className="apple-card rounded-[26px] p-5">
          <h2 className="ink-secondary text-xs font-bold tracking-wide uppercase">
            Roadmap Modules (Unavailable in Current Phase)
          </h2>
          <ul className="divide-hairline mt-3 divide-y">
            {UPCOMING_MODULES.map((m) => (
              <li key={m.phase} className="flex items-center justify-between py-3 text-xs">
                <span className="ink-primary font-medium">{m.name}</span>
                <span className="font-mono-code surface-elevated ink-secondary rounded-full px-2.5 py-0.5 font-semibold">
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

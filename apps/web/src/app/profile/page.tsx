"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ROLE_LABELS, t } from "@education-os/i18n";
import { Logout, ProfileCircle } from "@education-os/ui";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";

export default function ProfilePage() {
  return (
    <AppShell>
      <ProfileContent />
    </AppShell>
  );
}

function ProfileContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const router = useRouter();
  const queryClient = useQueryClient();

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST", credentials: "include" });
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display ink-primary text-2xl font-bold">{t(locale, "nav.profile")}</h1>
      <section className="apple-card space-y-4 rounded-[26px] p-5 text-sm">
        <div className="flex items-center gap-3.5">
          <span className="brand-tint flex h-14 w-14 items-center justify-center rounded-2xl">
            <ProfileCircle size={28} color="currentColor" variant="Bulk" />
          </span>
          <div>
            <div className="font-display ink-primary text-base font-bold">{me?.user.name}</div>
            <div className="ink-secondary text-xs">{me?.user.email}</div>
          </div>
        </div>
        <div className="surface-elevated space-y-1.5 rounded-2xl p-3.5 text-xs">
          <div className="ink-secondary">
            Active Role:{" "}
            <strong className="ink-primary">
              {me?.activeRole ? ROLE_LABELS[me.activeRole][locale] : "None"}
            </strong>
          </div>
          <div className="ink-secondary">
            Permissions granted: <strong className="ink-primary">{me?.permissions.length ?? 0}</strong>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="touch-target inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700"
        >
          <Logout size={16} color="#ffffff" variant="Bulk" />
          <span>{t(locale, "auth.signOut")}</span>
        </button>
      </section>
    </div>
  );
}

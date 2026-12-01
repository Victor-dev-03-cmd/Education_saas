"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ROLE_LABELS, t } from "@education-os/i18n";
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
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">{t(locale, "nav.profile")}</h1>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-xs">
        <div className="font-bold text-slate-900">{me?.user.name}</div>
        <div className="text-xs text-slate-600">{me?.user.email}</div>
        <div className="text-xs text-slate-600">
          Active Role: <strong>{me?.activeRole ? ROLE_LABELS[me.activeRole][locale] : "None"}</strong>
        </div>
        <div className="text-xs text-slate-600">
          Permissions granted: {me?.permissions.length ?? 0}
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="touch-target mt-3 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white"
        >
          {t(locale, "auth.signOut")}
        </button>
      </section>
    </div>
  );
}

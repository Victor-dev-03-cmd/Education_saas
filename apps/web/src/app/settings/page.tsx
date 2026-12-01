"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { t } from "@education-os/i18n";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

const COLOR_PRESETS = ["#0F766E", "#1D4ED8", "#7C3AED", "#B45309", "#0F172A", "#BE123C"];

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}

function SettingsContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const router = useRouter();
  const queryClient = useQueryClient();

  const canManage = me?.permissions.includes("institution:manage") ?? false;
  const [name, setName] = React.useState(me?.activeInstitution?.name ?? "");
  const [primaryColor, setPrimaryColor] = React.useState(
    me?.activeInstitution?.primaryColor ?? "#0F766E",
  );
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (me?.activeInstitution) {
      setName(me.activeInstitution.name);
      setPrimaryColor(me.activeInstitution.primaryColor);
    }
  }, [me?.activeInstitution]);

  const { data: sessionsData } = useQuery<{
    currentSessionId: string;
    sessions: Array<{ id: string; createdAt: string; expiresAt: string }>;
  }>({
    queryKey: ["sessions"],
    queryFn: () => apiFetch("/api/v1/auth/sessions"),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/institutions/current", {
        method: "PATCH",
        body: JSON.stringify({ name, primaryColor }),
      }),
    onSuccess: async () => {
      setStatusMsg(t(locale, "settings.saved"));
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
    onError: (err) => {
      setStatusMsg(err instanceof ApiRequestError ? err.message : "Update failed");
    },
  });

  async function handleRevokeAll() {
    await apiFetch("/api/v1/auth/sessions/revoke-all", { method: "POST" });
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-lg font-bold text-slate-900">{t(locale, "settings.title")}</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">Institution Name</label>
          <input
            disabled={!canManage}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="touch-target mt-1 w-full rounded-xl border border-slate-300 px-3 text-sm disabled:bg-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Configurable Primary Brand Color
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {COLOR_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                disabled={!canManage}
                onClick={() => setPrimaryColor(hex)}
                aria-label={`Select color ${hex}`}
                className={`h-9 w-9 rounded-full border-2 ${
                  primaryColor.toUpperCase() === hex ? "border-slate-900 scale-105" : "border-white"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="text"
              disabled={!canManage}
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="touch-target w-28 rounded-xl border border-slate-300 px-2.5 text-xs font-mono"
            />
          </div>
        </div>

        {statusMsg && <p className="text-xs font-medium text-teal-700">{statusMsg}</p>}

        {canManage && (
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="brand-bg touch-target rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {t(locale, "settings.save")}
          </button>
        )}
      </form>

      {/* Active Sessions & Revocation */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t(locale, "auth.sessionsTitle")}</h2>
            <p className="text-xs text-slate-500">
              Active sessions: {sessionsData?.sessions.length ?? 0} • MFA:{" "}
              {me?.user.twoFactorEnabled ? "Enabled" : "Optional (ready)"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRevokeAll()}
            className="touch-target rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100"
          >
            {t(locale, "auth.revokeAllSessions")}
          </button>
        </div>
      </section>
    </div>
  );
}

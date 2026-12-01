"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { INSTITUTION_TYPES, type InstitutionType, type Locale } from "@education-os/contracts";
import { LOCALE_LABELS, t } from "@education-os/i18n";
import {
  APPLE_COLOR_PRESETS,
  ColorSwatch,
  MagicStar,
  Moon,
  ShieldTick,
  Sun1,
  TickCircle,
  type AppearanceMode,
  type DensityMode,
} from "@education-os/ui";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}

function SettingsContent() {
  const { locale, appearance, setAppearance, density, setDensity, applyBrandColor } = useAppUi();
  const { data: me } = useAuthMe();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [switchingInst, setSwitchingInst] = React.useState(false);

  async function handleSwitchInstitution(institutionId: string) {
    setSwitchingInst(true);
    try {
      await apiFetch("/api/v1/auth/switch-institution", {
        method: "POST",
        body: JSON.stringify({ institutionId }),
      });
      await queryClient.invalidateQueries();
    } finally {
      setSwitchingInst(false);
    }
  }

  const canManage = me?.permissions.includes("institution:manage") ?? false;
  const [name, setName] = React.useState(me?.activeInstitution?.name ?? "");
  const [institutionType, setInstitutionType] = React.useState<InstitutionType>(
    me?.activeInstitution?.institutionType ?? "multi_branch_academy",
  );
  const [defaultLocale, setDefaultLocale] = React.useState<Locale>(
    me?.activeInstitution?.defaultLocale ?? "en",
  );
  const [primaryColor, setPrimaryColor] = React.useState(
    me?.activeInstitution?.primaryColor ?? "#0071E3",
  );
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (me?.activeInstitution) {
      setName(me.activeInstitution.name);
      setInstitutionType(me.activeInstitution.institutionType);
      setDefaultLocale(me.activeInstitution.defaultLocale);
      setPrimaryColor(me.activeInstitution.primaryColor);
    }
  }, [me?.activeInstitution]);

  function handleSelectColor(hex: string) {
    setPrimaryColor(hex);
    applyBrandColor(hex);
  }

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
        body: JSON.stringify({ name, institutionType, defaultLocale, primaryColor }),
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

  const appearanceOptions: Array<{
    id: AppearanceMode;
    label: string;
    desc: string;
    icon: typeof Sun1;
  }> = [
    { id: "tinted", label: "Tinted Glass", desc: "Apple translucent ambient wash", icon: MagicStar },
    { id: "light", label: "Apple Light", desc: "Pure crisp #F5F5F7 studio", icon: Sun1 },
    { id: "dark", label: "Space Dark", desc: "OLED black & titanium cards", icon: Moon },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display ink-primary text-2xl font-bold">
          {t(locale, "settings.title")}
        </h1>
        <p className="ink-secondary mt-1 text-xs">
          Customize Apple appearance themes, brand accent colors, typography density, and security
          sessions.
        </p>
      </div>

      {me && me.memberships.length > 1 && (
        <section className="apple-card flex flex-wrap items-center justify-between gap-3 rounded-[26px] p-5">
          <div>
            <h2 className="font-display ink-primary text-[15px] font-semibold">
              {t(locale, "dashboard.switchInstitution")}
            </h2>
            <p className="ink-secondary text-xs">Switch active tenant workspace</p>
          </div>
          <select
            aria-label={t(locale, "dashboard.switchInstitution")}
            disabled={switchingInst}
            value={me.activeInstitution?.id ?? ""}
            onChange={(e) => void handleSwitchInstitution(e.target.value)}
            className="apple-input touch-target rounded-2xl px-3.5 text-xs font-semibold"
          >
            {me.memberships.map((m) => (
              <option key={m.membershipId} value={m.institutionId}>
                {m.institutionName}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* Appearance & Surface Studio (Client-side Instant Switcher) */}
      <section className="apple-card rounded-[26px] p-5">
        <div className="flex items-center gap-2.5">
          <span className="brand-tint flex h-9 w-9 items-center justify-center rounded-2xl">
            <ColorSwatch size={20} color="currentColor" variant="Bulk" />
          </span>
          <div>
            <h2 className="font-display ink-primary text-[15px] font-semibold">
              Display & Appearance Studio
            </h2>
            <p className="ink-secondary text-xs">Applies instantly and saves offline on device</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {appearanceOptions.map((opt) => {
            const Icon = opt.icon;
            const active = appearance === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAppearance(opt.id)}
                className={`touch-target flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "brand-tint border-[var(--brand-primary)]"
                    : "surface-elevated border-hairline"
                }`}
              >
                <Icon size={22} color="currentColor" variant={active ? "Bulk" : "Linear"} />
                <div>
                  <div className="ink-primary text-xs font-semibold">{opt.label}</div>
                  <div className="ink-secondary text-[11px]">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl surface-elevated p-3.5">
          <div>
            <div className="ink-primary text-xs font-semibold">Interface Density</div>
            <div className="ink-secondary text-[11px]">
              Choose comfortable touch spacing or high-density tables
            </div>
          </div>
          <div className="flex gap-1.5">
            {(["comfortable", "compact"] as DensityMode[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDensity(d)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  density === d ? "brand-bg" : "ink-secondary surface-hover"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Institution Branding & Profile (Persisted to PostgreSQL) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="apple-card space-y-5 rounded-[26px] p-5"
      >
        <div>
          <h2 className="font-display ink-primary text-[15px] font-semibold">
            Institution Identity & Brand Color
          </h2>
          <p className="ink-secondary text-xs">
            Synced across every branch and staff/parent device in this institution
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="ink-primary block text-xs font-semibold">Institution Name</label>
            <input
              disabled={!canManage}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="apple-input touch-target mt-1.5 w-full rounded-2xl px-3.5 text-sm disabled:opacity-60"
            />
          </div>

          <div>
            <label className="ink-primary block text-xs font-semibold">Institution Category</label>
            <select
              disabled={!canManage}
              value={institutionType}
              onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
              className="apple-input touch-target mt-1.5 w-full rounded-2xl px-3.5 text-sm disabled:opacity-60"
            >
              {INSTITUTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="ink-primary block text-xs font-semibold">
            Default Institution Language
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["en", "ta", "si"] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                disabled={!canManage}
                onClick={() => setDefaultLocale(code)}
                className={`touch-target rounded-full px-4 text-xs font-semibold transition ${
                  defaultLocale === code
                    ? "brand-bg"
                    : "surface-elevated border-hairline border ink-primary"
                }`}
              >
                {LOCALE_LABELS[code]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="ink-primary block text-xs font-semibold">
            Curated Apple Accent Palette (Live Preview)
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {APPLE_COLOR_PRESETS.map((preset) => {
              const selected = primaryColor.toUpperCase() === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!canManage}
                  onClick={() => handleSelectColor(preset.hex)}
                  aria-label={`Select ${preset.name} (${preset.hex})`}
                  className={`touch-target flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition ${
                    selected
                      ? "border-[var(--brand-primary)] brand-tint"
                      : "surface-elevated border-hairline"
                  }`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-xs"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {selected && <TickCircle size={15} color="#ffffff" variant="Bold" />}
                  </span>
                  <div className="min-w-0">
                    <div className="ink-primary truncate text-xs font-semibold">{preset.name}</div>
                    <div className="font-mono-code ink-muted text-[10px]">{preset.hex}</div>
                  </div>
                </button>
              );
            })}

            <div className="surface-elevated border-hairline flex items-center gap-2 rounded-2xl border p-2.5">
              <input
                type="color"
                aria-label="Custom accent color picker"
                disabled={!canManage}
                value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#0071E3"}
                onChange={(e) => handleSelectColor(e.target.value.toUpperCase())}
                className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent"
              />
              <input
                type="text"
                disabled={!canManage}
                value={primaryColor}
                onChange={(e) => handleSelectColor(e.target.value)}
                className="font-mono-code ink-primary w-20 bg-transparent text-xs outline-none"
              />
            </div>
          </div>
        </div>

        {statusMsg && (
          <div className="apple-pill-emerald inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold">
            <TickCircle size={15} color="currentColor" variant="Bulk" />
            <span>{statusMsg}</span>
          </div>
        )}

        {canManage && (
          <div>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="brand-bg touch-target rounded-full px-6 py-2.5 text-xs font-semibold transition active:scale-95"
            >
              {t(locale, "settings.save")}
            </button>
          </div>
        )}
      </form>

      {/* Active Sessions & Revocation */}
      <section className="apple-card rounded-[26px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="brand-tint flex h-10 w-10 items-center justify-center rounded-2xl">
              <ShieldTick size={20} color="currentColor" variant="Bulk" />
            </span>
            <div>
              <h2 className="font-display ink-primary text-[15px] font-semibold">
                {t(locale, "auth.sessionsTitle")}
              </h2>
              <p className="ink-secondary text-xs">
                Active sessions: {sessionsData?.sessions.length ?? 0} • MFA:{" "}
                {me?.user.twoFactorEnabled ? "Enabled" : "Optional (ready)"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRevokeAll()}
            className="apple-notice-danger touch-target rounded-full px-4 py-2 text-xs font-semibold transition hover:opacity-90"
          >
            {t(locale, "auth.revokeAllSessions")}
          </button>
        </div>
      </section>
    </div>
  );
}

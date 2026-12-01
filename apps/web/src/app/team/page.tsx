"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ROLE_CODES, type RoleCode } from "@education-os/contracts";
import { ROLE_LABELS, t } from "@education-os/i18n";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

interface MembershipRow {
  membershipId: string;
  userName: string;
  userEmail: string;
  roleCode: RoleCode;
  roleName: string;
  status: string;
}

export default function TeamPage() {
  return (
    <AppShell>
      <TeamContent />
    </AppShell>
  );
}

function TeamContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const queryClient = useQueryClient();
  const [email, setEmail] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [roleCode, setRoleCode] = React.useState<RoleCode>("teacher");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const canManage = me?.permissions.includes("membership:manage") ?? false;

  const { data, isLoading } = useQuery<{ items: MembershipRow[] }>({
    queryKey: ["memberships", me?.activeInstitution?.id],
    queryFn: () => apiFetch("/api/v1/memberships"),
    enabled: Boolean(me?.activeInstitution?.id && me.permissions.includes("membership:read")),
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/memberships", {
        method: "POST",
        body: JSON.stringify({ email, fullName, roleCode }),
      }),
    onSuccess: async () => {
      setEmail("");
      setFullName("");
      setErrorMsg(null);
      await queryClient.invalidateQueries({ queryKey: ["memberships"] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiRequestError ? err.message : "Failed to assign role");
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">{t(locale, "team.title")}</h1>

      {canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignMutation.mutate();
          }}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
            {t(locale, "team.invite")}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="touch-target rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input
              required
              type="email"
              placeholder="member@institution.lk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="touch-target rounded-xl border border-slate-300 px-3 text-sm"
            />
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value as RoleCode)}
              className="touch-target rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {ROLE_CODES.filter((r) => r !== "platform_super_admin").map((code) => (
                <option key={code} value={code}>
                  {ROLE_LABELS[code][locale]}
                </option>
              ))}
            </select>
          </div>
          {errorMsg && <p className="text-xs font-medium text-rose-700">{errorMsg}</p>}
          <button
            type="submit"
            disabled={assignMutation.isPending}
            className="brand-bg touch-target rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {t(locale, "team.invite")}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <ul className="divide-y divide-slate-100">
            {(data?.items ?? []).map((m) => (
              <li key={m.membershipId} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">{m.userName}</div>
                  <div className="truncate text-xs text-slate-500">{m.userEmail}</div>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {ROLE_LABELS[m.roleCode][locale]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

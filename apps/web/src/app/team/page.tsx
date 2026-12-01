"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ROLE_CODES, type RoleCode } from "@education-os/contracts";
import { ROLE_LABELS, t } from "@education-os/i18n";
import { People, UserAdd } from "@education-os/ui";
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
    <div className="space-y-5">
      <div>
        <h1 className="font-display ink-primary text-2xl font-bold">{t(locale, "team.title")}</h1>
        <p className="ink-secondary text-xs">Role-based access across your institution</p>
      </div>

      {canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignMutation.mutate();
          }}
          className="apple-card space-y-3 rounded-[26px] p-5"
        >
          <div className="flex items-center gap-2">
            <UserAdd size={18} color="currentColor" variant="Bulk" className="brand-text" />
            <h2 className="ink-primary text-xs font-bold tracking-wide uppercase">
              {t(locale, "team.invite")}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="member@institution.lk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value as RoleCode)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            >
              {ROLE_CODES.filter((r) => r !== "platform_super_admin").map((code) => (
                <option key={code} value={code} className="text-slate-900">
                  {ROLE_LABELS[code][locale]}
                </option>
              ))}
            </select>
          </div>
          {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
          <button
            type="submit"
            disabled={assignMutation.isPending}
            className="brand-bg touch-target rounded-full px-5 py-2 text-xs font-semibold"
          >
            {t(locale, "team.invite")}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="apple-card h-44 animate-pulse rounded-[26px]" />
      ) : (
        <div className="apple-card overflow-hidden rounded-[26px]">
          <ul className="divide-hairline divide-y">
            {(data?.items ?? []).map((m) => (
              <li key={m.membershipId} className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="brand-tint flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                    <People size={19} color="currentColor" variant="Bulk" />
                  </span>
                  <div className="min-w-0">
                    <div className="ink-primary truncate text-sm font-semibold">{m.userName}</div>
                    <div className="ink-secondary truncate text-xs">{m.userEmail}</div>
                  </div>
                </div>
                <span className="brand-tint shrink-0 rounded-full px-3 py-1 text-xs font-semibold">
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

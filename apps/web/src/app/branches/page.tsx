"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { t } from "@education-os/i18n";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

interface BranchItem {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string | null;
  phone: string | null;
  isActive: boolean;
}

export default function BranchesPage() {
  return (
    <AppShell>
      <BranchesContent />
    </AppShell>
  );
}

function BranchesContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = React.useState(false);
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [city, setCity] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const canManage = me?.permissions.includes("branch:manage") ?? false;

  const { data, isLoading } = useQuery<{ items: BranchItem[]; pagination: { total: number } }>({
    queryKey: ["branches", me?.activeInstitution?.id],
    queryFn: () => apiFetch("/api/v1/branches?page=1&pageSize=20"),
    enabled: Boolean(me?.activeInstitution?.id),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/branches", {
        method: "POST",
        body: JSON.stringify({ name, code: code.toUpperCase(), city }),
      }),
    onSuccess: async () => {
      setName("");
      setCode("");
      setCity("");
      setShowForm(false);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ["branches"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiRequestError ? err.message : "Failed to create branch");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{t(locale, "branches.title")}</h1>
          <p className="text-xs text-slate-500">
            Tenant-scoped branches ({data?.pagination.total ?? 0})
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="brand-bg touch-target rounded-xl px-4 py-2 text-xs font-semibold shadow-xs"
          >
            {showForm ? t(locale, "common.cancel") : t(locale, "branches.create")}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Branch Name (e.g. Galle Campus)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="touch-target rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input
              required
              placeholder="Code (e.g. GAL01)"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="touch-target rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input
              required
              placeholder="City (e.g. Galle)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="touch-target rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          {formError && <p className="text-xs font-medium text-rose-700">{formError}</p>}
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="brand-bg touch-target rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {t(locale, "common.create")}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          {t(locale, "branches.empty")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data?.items.map((b) => (
            <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{b.name}</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {b.code}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{b.city}</p>
              {b.address && <p className="mt-1 text-xs text-slate-500">{b.address}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

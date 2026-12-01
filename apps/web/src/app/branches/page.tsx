"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { t } from "@education-os/i18n";
import { Building } from "@education-os/ui";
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
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display ink-primary text-2xl font-bold">
            {t(locale, "branches.title")}
          </h1>
          <p className="ink-secondary text-xs">
            Tenant-scoped campuses & tuition centres ({data?.pagination.total ?? 0})
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="brand-bg touch-target rounded-full px-5 py-2 text-xs font-semibold transition active:scale-95"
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
          className="apple-card space-y-3 rounded-[26px] p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Branch Name (e.g. Galle Campus)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <input
              required
              placeholder="Code (e.g. GAL01)"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
            <input
              required
              placeholder="City (e.g. Galle)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-sm"
            />
          </div>
          {formError && <p className="apple-text-danger text-xs font-medium">{formError}</p>}
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="brand-bg touch-target rounded-full px-5 py-2 text-xs font-semibold"
          >
            {t(locale, "common.create")}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="apple-card h-28 animate-pulse rounded-[26px]" />
          ))}
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="apple-card ink-secondary rounded-[26px] p-8 text-center text-sm">
          {t(locale, "branches.empty")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {data?.items.map((b) => (
            <div
              key={b.id}
              className="apple-card apple-card-interactive rounded-[26px] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="brand-tint flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                    <Building size={20} color="currentColor" variant="Bulk" />
                  </span>
                  <div>
                    <h2 className="font-display ink-primary text-sm font-bold">{b.name}</h2>
                    <p className="ink-secondary text-xs">{b.city}</p>
                  </div>
                </div>
                <span className="font-mono-code brand-tint rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                  {b.code}
                </span>
              </div>
              {b.address && <p className="ink-muted mt-3 text-xs">{b.address}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

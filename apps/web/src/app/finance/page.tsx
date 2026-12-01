"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatColomboDateTime, formatLkr } from "@education-os/i18n";
import { TickCircle, Verify, Wallet3 } from "@education-os/ui";
import { AppShell, useAuthMe } from "@/components/app-shell";
import { useAppUi } from "@/components/providers";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

interface BillingSummaryResponse {
  pricing: {
    institutionRegistrationLkr: number;
    studentCreationLkr: number;
    institutionMonthlyLkr: number;
    studentPortalMonthlyLkr: number;
    currency: string;
  };
  subscription: {
    id: string;
    billingStatus: string;
    monthlyFeeMinor: number;
    lastPaymentReference: string | null;
    currentPeriodEnd: string;
  } | null;
  stats: {
    totalStudents: number;
    activePortalStudents: number;
    inactivePortalStudents: number;
  };
  students: Array<{
    id: string;
    fullName: string;
    studentLoginCode: string | null;
    portalAccessStatus: string;
  }>;
  payments: Array<{
    id: string;
    paymentCategory: string;
    amountMinor: number;
    method: string;
    referenceNumber: string;
    status: string;
    createdAt: string;
  }>;
}

export default function FinancePage() {
  return (
    <AppShell>
      <FinanceContent />
    </AppShell>
  );
}

function FinanceContent() {
  const { locale } = useAppUi();
  const { data: me } = useAuthMe();
  const queryClient = useQueryClient();

  const [refNumber, setRefNumber] = React.useState("");
  const [method, setMethod] = React.useState<"bank_transfer" | "card" | "cash">("bank_transfer");
  const [selectedStudentId, setSelectedStudentId] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const { data, isLoading } = useQuery<BillingSummaryResponse>({
    queryKey: ["billing", me?.activeInstitution?.id],
    queryFn: () => apiFetch<BillingSummaryResponse>("/api/v1/billing/summary"),
    enabled: Boolean(me?.activeInstitution?.id),
  });

  const payMutation = useMutation({
    mutationFn: (payload: {
      paymentCategory: "institution_monthly" | "student_portal_monthly";
      studentId?: string;
    }) =>
      apiFetch("/api/v1/billing/payments", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          method,
          referenceNumber: refNumber.trim() || `REF-${Date.now().toString().slice(-6)}`,
        }),
      }),
    onSuccess: async () => {
      setRefNumber("");
      setFeedback("Payment recorded and subscription activated for 30 days.");
      await queryClient.invalidateQueries({ queryKey: ["billing"] });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (err) => {
      setFeedback(err instanceof ApiRequestError ? err.message : "Payment failed");
    },
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="apple-card h-36 animate-pulse rounded-[26px]" />
        <div className="apple-card h-48 animate-pulse rounded-[26px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display ink-primary text-2xl font-bold">
          Subscriptions & LKR Billing
        </h1>
        <p className="ink-secondary text-xs">
          Free registration & free student creation • LKR 3,000/mo Institution Plan • LKR 500/mo
          Student Portal Access
        </p>
      </div>

      {/* Pricing & Plan Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Institution Monthly Plan (LKR 3,000 / mo) */}
        <section className="apple-card space-y-4 rounded-[26px] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="brand-tint rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                Institution Plan
              </span>
              <h2 className="font-display ink-primary mt-2 text-2xl font-bold tabular-nums">
                LKR 3,000<span className="ink-secondary text-sm font-medium"> / month</span>
              </h2>
              <p className="ink-secondary mt-0.5 text-xs">
                Unlimited free student records • Multi-branch ERP • Safety Engine
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                data.subscription?.billingStatus === "active"
                  ? "apple-pill-emerald"
                  : "apple-notice-amber"
              }`}
            >
              {data.subscription?.billingStatus === "active" ? "Active" : "Pending Payment"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as "bank_transfer" | "card" | "cash")}
              className="apple-input touch-target rounded-2xl px-3.5 text-xs font-semibold"
            >
              <option value="bank_transfer">Bank Transfer (LKR)</option>
              <option value="card">Card Payment</option>
              <option value="cash">Cash Receipt</option>
            </select>
            <input
              placeholder="Payment Ref / Slip #"
              value={refNumber}
              onChange={(e) => setRefNumber(e.target.value)}
              className="apple-input touch-target rounded-2xl px-3.5 text-xs"
            />
          </div>

          <button
            type="button"
            disabled={payMutation.isPending}
            onClick={() => payMutation.mutate({ paymentCategory: "institution_monthly" })}
            className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold"
          >
            <Wallet3 size={16} color="#ffffff" variant="Bulk" />
            <span>Pay LKR 3,000 Monthly Plan</span>
          </button>
        </section>

        {/* Student Portal Access Plan (LKR 500 / mo / student) */}
        <section className="apple-card space-y-4 rounded-[26px] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="brand-tint rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                Student Portal Access
              </span>
              <h2 className="font-display ink-primary mt-2 text-2xl font-bold tabular-nums">
                LKR 500<span className="ink-secondary text-sm font-medium"> / student / mo</span>
              </h2>
              <p className="ink-secondary mt-0.5 text-xs">
                Unlocks Student ID login portal access • Active: {data.stats.activePortalStudents} /{" "}
                {data.stats.totalStudents}
              </p>
            </div>
          </div>

          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="apple-input touch-target w-full rounded-2xl px-3.5 text-xs font-semibold"
          >
            <option value="">Select Student ID to activate…</option>
            {data.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentLoginCode ?? "ID"} — {s.fullName} ({s.portalAccessStatus})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedStudentId || payMutation.isPending}
            onClick={() =>
              payMutation.mutate({
                paymentCategory: "student_portal_monthly",
                studentId: selectedStudentId,
              })
            }
            className="brand-bg touch-target flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold disabled:opacity-50"
          >
            <Verify size={16} color="#ffffff" variant="Bulk" />
            <span>Activate Selected Student (LKR 500)</span>
          </button>
        </section>
      </div>

      {feedback && (
        <div className="apple-pill-emerald inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold">
          <TickCircle size={15} color="currentColor" variant="Bulk" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Payment History */}
      <section className="apple-card rounded-[26px] p-5">
        <h2 className="font-display ink-primary text-[15px] font-semibold">
          Subscription Payment History
        </h2>
        {data.payments.length === 0 ? (
          <p className="ink-secondary mt-2 text-xs">No subscription payments recorded yet.</p>
        ) : (
          <ul className="divide-hairline mt-3 divide-y">
            {data.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <div className="ink-primary font-semibold">
                    {p.paymentCategory === "institution_monthly"
                      ? "Institution Monthly Subscription"
                      : "Student Portal Access (Monthly)"}
                  </div>
                  <div className="font-mono-code ink-muted text-[11px]">
                    Ref: {p.referenceNumber} • {p.method}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display ink-primary font-bold tabular-nums">
                    {formatLkr(p.amountMinor, locale)}
                  </div>
                  <div className="ink-muted text-[11px]">
                    {formatColomboDateTime(p.createdAt, locale)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

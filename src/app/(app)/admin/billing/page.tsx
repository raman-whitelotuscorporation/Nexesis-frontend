"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthorization } from "@/hooks/useAuthorization";
import {
  fetchAdminSubscriptions,
  fetchAdminBillingAnalytics,
  fetchAdminRevenueReport,
  extendAdminTrial,
  type AdminSubscription,
  type AdminBillingAnalytics,
} from "@/lib/api";

type Tab = "overview" | "subscriptions" | "revenue";

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const formatNumber = (value: number) => numberFormat.format(value || 0);

function formatCurrency(amountCents: number, currency: string): string {
  const amount = amountCents / 100;
  const symbols: Record<string, string> = { usd: "$", eur: "€", gbp: "£", inr: "₹" };
  const symbol = symbols[currency.toLowerCase()] || `${currency.toUpperCase()} `;
  return `${symbol}${formatNumber(amount)}`;
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    active: { bg: "rgba(16,185,129,0.15)", text: "#10b981" },
    trialing: { bg: "rgba(59,130,246,0.15)", text: "#3b82f6" },
    past_due: { bg: "rgba(245,158,11,0.15)", text: "#f59e0b" },
    canceled: { bg: "rgba(239,68,68,0.15)", text: "#ef4444" },
    expired: { bg: "rgba(107,114,128,0.15)", text: "#6b7280" },
  };
  const style = colors[status] || colors.expired;
  return (
    <span
      className="px-2 py-0.5 rounded-full text-xs font-medium"
      style={{ background: style.bg, color: style.text }}
    >
      {status}
    </span>
  );
}

function MetricCard({ title, value, subtitle }: { title: string; value: string | number; subtitle?: string }) {
  return (
    <div className="rounded-xl p-4" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
      <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>{title}</p>
      <p className="mt-1 text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
        {typeof value === "number" ? formatNumber(value) : value}
      </p>
      {subtitle && <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>{subtitle}</p>}
    </div>
  );
}

function OverviewTab({ analytics }: { analytics: AdminBillingAnalytics }) {
  const primaryCurrency = Object.keys(analytics.mrr)[0] || "inr";
  const mrrValue = analytics.mrr[primaryCurrency] || 0;
  const revenue30d = analytics.revenue_30d[primaryCurrency] || 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Total Subscriptions" value={analytics.summary.total_subscriptions} />
        <MetricCard title="Active" value={analytics.summary.active_subscriptions} subtitle="Paying customers" />
        <MetricCard title="Trialing" value={analytics.summary.trialing_subscriptions} subtitle="In free trial" />
        <MetricCard
          title="MRR"
          value={formatCurrency(mrrValue, primaryCurrency)}
          subtitle="Monthly recurring revenue"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Revenue (30d)" value={formatCurrency(revenue30d, primaryCurrency)} />
        <MetricCard title="New Subscriptions (30d)" value={analytics.new_subscriptions_30d} />
        <MetricCard title="Cancellations (30d)" value={analytics.cancellations_30d} />
        <MetricCard title="Trials Ending Soon" value={analytics.trials_ending_soon} subtitle="Next 7 days" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl p-5" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
          <h3 className="font-semibold mb-4" style={{ color: "var(--text-primary)" }}>Status Breakdown</h3>
          <div className="space-y-2">
            {Object.entries(analytics.status_breakdown).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <StatusBadge status={status} />
                <span className="font-medium" style={{ color: "var(--text-primary)" }}>{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl p-5" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
          <h3 className="font-semibold mb-4" style={{ color: "var(--text-primary)" }}>Plans Breakdown</h3>
          <div className="space-y-2">
            {analytics.plans_breakdown.map((plan) => (
              <div key={plan.plan_key} className="flex items-center justify-between">
                <span style={{ color: "var(--text-secondary)" }}>{plan.plan_name}</span>
                <span className="font-medium" style={{ color: "var(--text-primary)" }}>{plan.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SubscriptionsTab() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(0);
  const limit = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "subscriptions", statusFilter, page],
    queryFn: () => fetchAdminSubscriptions({ status: statusFilter || undefined, limit, offset: page * limit }),
  });

  const extendTrialMutation = useMutation({
    mutationFn: ({ tenantId, days }: { tenantId: string; days: number }) => extendAdminTrial(tenantId, days),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "subscriptions"] }),
  });

  const subscriptions = data?.subscriptions || [];
  const totalCount = data?.total_count || 0;
  const totalPages = Math.ceil(totalCount / limit);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          className="rounded-lg px-3 py-2 text-sm"
          style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="trialing">Trialing</option>
          <option value="past_due">Past Due</option>
          <option value="canceled">Canceled</option>
        </select>
        <span className="text-sm" style={{ color: "var(--text-muted)" }}>
          {totalCount} subscription{totalCount !== 1 ? "s" : ""}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-lg animate-pulse" style={{ background: "var(--surface-hover)" }} />
          ))}
        </div>
      ) : subscriptions.length === 0 ? (
        <div className="rounded-xl p-8 text-center" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
          <p style={{ color: "var(--text-muted)" }}>No subscriptions found</p>
        </div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "var(--surface-hover)" }}>
                <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Organization</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Plan</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Status</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Period End</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {subscriptions.map((sub: AdminSubscription) => (
                <tr key={sub.id} style={{ borderTop: "1px solid var(--border)" }}>
                  <td className="px-4 py-3">
                    <p className="font-medium" style={{ color: "var(--text-primary)" }}>{sub.organization_name}</p>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>{sub.tenant_id}</p>
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--text-secondary)" }}>{sub.plan_name}</td>
                  <td className="px-4 py-3"><StatusBadge status={sub.status} /></td>
                  <td className="px-4 py-3" style={{ color: "var(--text-secondary)" }}>
                    {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {sub.status === "trialing" && (
                      <button
                        onClick={() => extendTrialMutation.mutate({ tenantId: sub.tenant_id, days: 7 })}
                        disabled={extendTrialMutation.isPending}
                        className="text-xs px-2 py-1 rounded"
                        style={{ background: "var(--accent)", color: "white" }}
                      >
                        +7 days
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="px-3 py-1 rounded text-sm disabled:opacity-50"
            style={{ border: "1px solid var(--border)", color: "var(--text-secondary)" }}
          >
            Previous
          </button>
          <span className="text-sm" style={{ color: "var(--text-muted)" }}>
            Page {page + 1} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="px-3 py-1 rounded text-sm disabled:opacity-50"
            style={{ border: "1px solid var(--border)", color: "var(--text-secondary)" }}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function RevenueTab() {
  const [days, setDays] = useState(30);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "revenue", days],
    queryFn: () => fetchAdminRevenueReport(days),
  });

  const totals = data?.totals || {};
  const primaryCurrency = Object.keys(totals)[0] || "inr";
  const totalRevenue = totals[primaryCurrency]?.amount_cents || 0;
  const totalPayments = totals[primaryCurrency]?.count || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-lg px-3 py-2 text-sm"
          style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background: "var(--surface-card)" }} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricCard
              title={`Total Revenue (${days}d)`}
              value={formatCurrency(totalRevenue, primaryCurrency)}
            />
            <MetricCard title="Payments" value={totalPayments} />
          </div>

          {Object.keys(totals).length > 1 && (
            <div className="rounded-xl p-5" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
              <h3 className="font-semibold mb-4" style={{ color: "var(--text-primary)" }}>By Currency</h3>
              <div className="space-y-2">
                {Object.entries(totals).map(([currency, { amount_cents, count }]) => (
                  <div key={currency} className="flex items-center justify-between">
                    <span className="uppercase font-medium" style={{ color: "var(--text-secondary)" }}>{currency}</span>
                    <div className="text-right">
                      <span className="font-medium" style={{ color: "var(--text-primary)" }}>
                        {formatCurrency(amount_cents, currency)}
                      </span>
                      <span className="ml-2 text-xs" style={{ color: "var(--text-muted)" }}>
                        ({count} payment{count !== 1 ? "s" : ""})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AdminBillingPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const { can, isLoading: authLoading } = useAuthorization();
  const authorized = can("billing.admin", "platform");

  const analyticsQuery = useQuery({
    queryKey: ["admin", "billing", "analytics"],
    queryFn: fetchAdminBillingAnalytics,
    enabled: authorized,
    staleTime: 60_000,
  });

  if (authLoading) {
    return (
      <main className="mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-y-auto p-5 sm:p-8">
        <div className="h-8 w-48 animate-pulse rounded" style={{ background: "var(--surface-hover)" }} />
        <div className="mt-5 h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-card)" }} />
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="mx-auto min-h-0 w-full max-w-4xl flex-1 overflow-y-auto p-5 sm:p-8">
        <div className="rounded-2xl p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
          <h1 className="text-xl font-semibold" style={{ color: "var(--text-primary)" }}>Access Denied</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>
            Platform billing admin permission is required to access this page.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-0 w-full max-w-6xl flex-1 space-y-5 overflow-y-auto p-5 pb-10 sm:p-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--accent)" }}>
          Platform Administration
        </p>
        <h1 className="mt-1 text-2xl font-bold" style={{ color: "var(--text-primary)" }}>Billing Dashboard</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
          Manage subscriptions and view revenue analytics across all organizations.
        </p>
      </header>

      <div className="flex gap-2">
        {(["overview", "subscriptions", "revenue"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-4 py-2 rounded-lg text-sm font-medium capitalize"
            style={{
              background: tab === t ? "var(--accent)" : "var(--surface-card)",
              color: tab === t ? "white" : "var(--text-secondary)",
              border: `1px solid ${tab === t ? "var(--accent)" : "var(--border)"}`,
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        analyticsQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background: "var(--surface-card)" }} />
            ))}
          </div>
        ) : analyticsQuery.data ? (
          <OverviewTab analytics={analyticsQuery.data} />
        ) : (
          <div className="rounded-xl p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
            <p style={{ color: "var(--text-muted)" }}>Failed to load analytics</p>
          </div>
        )
      )}

      {tab === "subscriptions" && <SubscriptionsTab />}
      {tab === "revenue" && <RevenueTab />}
    </main>
  );
}

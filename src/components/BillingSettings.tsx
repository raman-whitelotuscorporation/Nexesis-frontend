"use client";

import { useQueryClient } from "@tanstack/react-query";
import BillingDetails from "@/components/BillingDetails";
import RazorpayPlans from "@/components/RazorpayPlans";
import { useBilling } from "@/hooks/useBilling";

const card = { background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-primary)" };
const muted = { color: "var(--text-muted)" };
const date = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

function Meter({ label, value, percent }: { label: string; value: string; percent: number }) {
  const color = percent >= 100 ? "#dc2626" : percent >= 80 ? "#d97706" : "var(--accent)";
  return (
    <div className="rounded-xl p-4" style={card}>
      <p className="text-xs" style={muted}>{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
      <div role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-500/20">
        <div className="h-full rounded-full" style={{ width: `${Math.min(percent, 100)}%`, background: color }} />
      </div>
    </div>
  );
}

export default function BillingSettings() {
  const { subscription, usage, payments, isLoading } = useBilling();
  const gate = useQueryClient().getQueriesData<{ is_owner: boolean }>({ queryKey: ["plan-gate"] })[0]?.[1];

  if (gate?.is_owner === false) {
    return <p className="text-sm" style={muted}>Only the workspace owner can manage billing.</p>;
  }
  if (isLoading) return <div role="status" aria-label="Loading billing" className="h-40 animate-pulse rounded-2xl" style={card} />;

  const n = (v?: number | null) => (v == null ? "Unlimited" : v.toLocaleString("en-IN"));

  return (
    <div className="space-y-5">
      <header className="rounded-2xl p-5" style={card}>
        <p className="text-xs" style={muted}>Current plan</p>
        <h2 className="text-2xl font-bold">{subscription?.plan_name ?? "No plan"}</h2>
        {subscription && (
          <p className="mt-1 text-sm" style={muted}>
            {subscription.paid_until && `Paid until ${date(subscription.paid_until)}. `}
            Token limit resets on {date(subscription.current_period_end)}.
          </p>
        )}
      </header>

      {usage && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Meter label="AI tokens" value={`${n(usage.tokens_used)} of ${n(usage.tokens_limit)}`} percent={usage.tokens_percentage} />
          <Meter label="Documents today" value={`${n(usage.documents_today)} of ${n(usage.documents_daily_limit)}`} percent={usage.documents_percentage} />
          <Meter label="Storage" value={`${usage.storage_used_display} of ${usage.storage_limit_display ?? "Unlimited"}`} percent={usage.storage_percentage} />
          <Meter label="Team members" value={`${usage.users_count} of ${usage.users_limit}`} percent={usage.users_percentage} />
        </div>
      )}

      <RazorpayPlans />
      <BillingDetails />

      {payments.length > 0 && (
        <section className="rounded-2xl p-5" style={card}>
          <h3 className="mb-2 font-semibold">Payment history</h3>
          {payments.map((p) => (
            <div key={p.id} className="flex justify-between gap-3 py-2 text-sm" style={{ borderTop: "1px solid var(--border)" }}>
              <span>{p.description ?? "Payment"}<span className="block text-xs" style={muted}>{date(p.paid_at ?? p.created_at)} · {p.status}</span></span>
              <span className="font-semibold">₹{(p.amount_cents / 100).toLocaleString("en-IN")}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

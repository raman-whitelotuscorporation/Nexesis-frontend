"use client";

import BillingDetails from "@/components/BillingDetails";
import { usePrice } from "@/lib/prices";
import { useState } from "react";
import { authFetch, BASE_URL } from "@/lib/api";
import { pay } from "@/components/RazorpayPlans";

export const PLANS = [
  { key: "free", name: "Free", price: "", per: "", cta: "Start with Free",
    features: ["3 team members", "100K AI tokens a month", "5 documents a day", "100 MB storage"] },
  { key: "pro", name: "Pro", price: "", per: "/ 30 days", cta: "Buy Pro",
    features: ["10 team members", "3M AI tokens", "50 documents a day", "5 GB storage", "Extra token packs", "Yearly option in Settings"] },
  { key: "enterprise", name: "Enterprise", price: "Custom", per: "", cta: "Contact sales",
    features: ["Limits agreed with you", "Single sign-on", "Dedicated support", "Custom integrations"] },
];

export default function MembershipModal({ isOwner, onDone, onSignOut }: {
  isOwner: boolean;
  onDone: () => void;
  onSignOut: () => void;
}) {
  const price = usePrice();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function choose(key: string) {
    if (key === "enterprise") {
      window.location.href = "mailto:sales@nexesis.ai?subject=Enterprise%20plan";
      return;
    }
    setBusy(key);
    setError("");
    try {
      if (key === "free") {
        const res = await authFetch(`${BASE_URL}/api/billing/gate/free`, { method: "POST" });
        if (!res.ok) throw new Error("Could not start the Free plan. Please retry.");
        onDone();
      } else if (await pay("pro")) {
        onDone();
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  return (
    <main aria-labelledby="plan-title" className="h-screen overflow-y-auto px-4 py-10" style={{ background: "var(--surface-page)", color: "var(--text-primary)" }}>
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 text-center">
          <h1 id="plan-title" className="text-3xl font-bold">
            {isOwner ? "Choose a plan to get started" : "Your workspace needs a plan"}
          </h1>
          <p className="mt-2" style={{ color: "var(--text-muted)" }}>
            {isOwner ? "You can upgrade later from Settings. No plan renews automatically."
              : "Ask your workspace owner to choose one, then reload this page."}
          </p>
        </header>

        {error && <p role="alert" className="mb-4 rounded-lg border border-red-500 px-4 py-3 text-sm text-red-500">{error}</p>}

        {isOwner && (
          <div className="grid gap-5 md:grid-cols-3">
            {PLANS.map((plan) => {
              const main = plan.key === "pro";
              return (
                <section key={plan.key} className="flex flex-col rounded-2xl p-6" style={{ background: "var(--surface-card)", border: main ? "2px solid var(--accent)" : "1px solid var(--border)" }}>
                  <h2 className="flex items-center justify-between text-lg font-semibold">
                    {plan.name}
                    {main && <span className="rounded-full px-2 py-0.5 text-xs text-white" style={{ background: "var(--accent)" }}>Recommended</span>}
                  </h2>
                  <p className="my-4">
                    <span className="text-4xl font-bold">{plan.key === "pro" ? price("pro") : plan.price}</span>{" "}
                    <span className="text-sm" style={{ color: "var(--text-muted)" }}>{plan.per}</span>
                  </p>
                  <ul className="mb-6 flex-1 space-y-2 text-sm">
                    {plan.features.map((f) => <li key={f}>✓ {f}</li>)}
                  </ul>
                  <button onClick={() => choose(plan.key)} disabled={busy !== null} className="w-full rounded-xl py-3 font-semibold disabled:opacity-50"
                    style={{ background: main ? "var(--accent)" : "transparent", color: main ? "white" : "var(--text-primary)", border: main ? "none" : "1px solid var(--border)" }}>
                    {busy === plan.key ? "Please wait…" : plan.cta}
                  </button>
                </section>
              );
            })}
          </div>
        )}

        {isOwner && <div className="mt-6"><BillingDetails /></div>}

        <p className="mt-8 text-center">
          <button onClick={onSignOut} className="text-sm underline" style={{ color: "var(--text-muted)" }}>Sign out</button>
        </p>
      </div>
    </main>
  );
}

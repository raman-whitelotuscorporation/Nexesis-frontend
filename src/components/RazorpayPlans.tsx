"use client";

import { usePrice } from "@/lib/prices";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authFetch, BASE_URL } from "@/lib/api";
import { useBilling } from "@/hooks/useBilling";

async function post(path: string, body: object) {
  const res = await authFetch(`${BASE_URL}/api/billing/razorpay/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? "Payment failed");
  return data;
}

function loadCheckout() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("Could not load Razorpay")); };
    document.body.appendChild(script);
  });
}

/** Resolves true once paid and verified, false if the person closes checkout. */
export async function pay(sku: string): Promise<boolean> {
  await loadCheckout();
  const order = await post("order", { sku });
  return new Promise((resolve, reject) => {
    new (window as any).Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      name: "Nexesis AI",
      modal: { ondismiss: () => resolve(false) },
      handler: (r: Record<string, string>) =>
        post("verify", {
          order_id: r.razorpay_order_id,
          payment_id: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        }).then(
          () => resolve(true),
          (e: Error) => reject(new Error(`${e.message}. Payment ID: ${r.razorpay_payment_id}`)),
        ),
    }).open();
  });
}

const card = { background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-primary)" };
const muted = { color: "var(--text-muted)" };
const primary = "rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40";

export default function RazorpayPlans() {
  const price = usePrice();
  const { subscription } = useBilling();
  const qc = useQueryClient();
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const plan = subscription?.plan_key ?? "free";

  async function buy(sku: string) {
    setBusy(true);
    setMessage("");
    try {
      if (await pay(sku)) {
        setMessage("Payment received. Your plan is updated.");
        qc.invalidateQueries({ queryKey: ["billing"] });
      }
    } catch (e) {
      setMessage((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {message && <p role="status" className="rounded-xl px-4 py-3 text-sm" style={card}>{message}</p>}
      {plan !== "enterprise" && (
        <section className="rounded-2xl p-5" style={{ ...card, border: "2px solid var(--accent)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">Pro</h3>
            <div role="group" aria-label="Billing term" className="flex rounded-lg p-1 text-xs" style={{ border: "1px solid var(--border)" }}>
              {[false, true].map((v) => (
                <button key={String(v)} aria-pressed={yearly === v} onClick={() => setYearly(v)} className="rounded-md px-3 py-1.5 font-medium"
                  style={yearly === v ? { background: "var(--accent)", color: "white" } : muted}>
                  {v ? "Yearly" : "Monthly"}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold">
            {price(yearly ? "pro_yearly" : "pro")} <span className="text-sm font-normal" style={muted}>/ {yearly ? "365 days" : "30 days"}</span>
          </p>
          <p className="mt-1 text-sm" style={muted}>10 users · 3M AI tokens a month · 50 documents a day · 5 GB storage</p>
          <button className={`${primary} mt-4`} style={{ background: "var(--accent)" }} disabled={busy} onClick={() => buy(yearly ? "pro_yearly" : "pro")}>
            {plan === "pro" ? "Extend Pro" : "Upgrade to Pro"}
          </button>
          <p className="mt-2 text-xs" style={muted}>No auto-renewal. Renew early and the time is added.</p>
        </section>
      )}
      <section className="rounded-2xl p-5" style={card}>
        <h3 className="font-semibold">Extra tokens</h3>
        <p className="text-xs" style={muted}>{plan === "free" ? "Available on paid plans." : "Valid until your monthly reset."}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[["tokens_1m", "1M tokens"], ["tokens_5m", "5M tokens"]].map(([sku, label]) => (
            <button key={sku} disabled={busy || plan === "free"} onClick={() => buy(sku)} className="flex justify-between rounded-xl px-4 py-3 text-sm disabled:opacity-40" style={{ border: "1px solid var(--border)" }}>
              <span>{label}</span><span className="font-semibold">{price(sku)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

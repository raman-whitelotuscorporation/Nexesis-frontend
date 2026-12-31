"use client";

import { useEffect, useState } from "react";
import { authFetch, BASE_URL } from "@/lib/api";

async function post(action: string, body: object = {}) {
  const res = await authFetch(`${BASE_URL}/api/billing/razorpay/${action}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? "Request failed");
  return data;
}

function print(inv: any) {
  const win = window.open("", "_blank");
  if (!win) return;
  const money = (p: number) => `₹${(p / 100).toFixed(2)}`;
  const lines = [
    `Invoice ${inv.number}    Date ${inv.date}`,
    `Supplier: ${inv.seller.name}, ${inv.seller.address}. GSTIN ${inv.seller.gstin}`,
    `Recipient: ${inv.buyer.name}, ${inv.buyer.address}. GSTIN ${inv.buyer.gstin || "Unregistered"}`,
    `Place of supply: ${inv.place_of_supply}`,
    `${inv.item} (SAC ${inv.seller.sac})`,
    `Taxable value: ${money(inv.taxable)}    GST rate: ${inv.rate}%`,
    ...Object.entries(inv.taxes).map(([k, v]) => `${k}: ${money(v as number)}`),
    `Total: ${money(inv.total)}    Reverse charge: No`,
    `Authorised signatory: ${inv.signatory}  ______________`,
  ];
  for (const [tag, value] of [["h1", "Tax Invoice"], ...lines.map((l) => ["p", l])]) {
    const el = win.document.createElement(tag);
    el.textContent = value;
    win.document.body.appendChild(el);
  }
  win.print();
}

export default function BillingDetails() {
  const [form, setForm] = useState({ name: "", address: "", state: "", gstin: "" });
  const [states, setStates] = useState<Record<string, string>>({});
  const [invoices, setInvoices] = useState<any[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`${BASE_URL}/api/billing/catalog`).then((r) => r.json()).then((d) => setStates(d.states ?? {})).catch(() => {});
    post("profile").then((d) => { if (d.profile) setForm(d.profile); }).catch(() => {});
    post("invoices").then((d) => setInvoices(d.invoices)).catch(() => {});
  }, []);

  const field = (key: keyof typeof form, label: string) => (
    <input aria-label={label} placeholder={label} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      className="rounded-lg border border-gray-500/40 bg-transparent px-3 py-2 text-sm" />
  );

  return (
    <section className="space-y-3 rounded-xl border border-gray-500/30 p-4" style={{ color: "var(--text-primary)" }}>
      <h3 className="font-semibold">Billing details for GST invoices</h3>
      <div className="grid gap-2 md:grid-cols-2">
        {field("name", "Legal name")}
        {field("address", "Address")}
        <select aria-label="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}
          className="rounded-lg border border-gray-500/40 px-3 py-2 text-sm" style={{ background: "var(--surface-card)" }}>
          <option value="">Select state</option>
          {Object.entries(states).sort().map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
        {field("gstin", "GSTIN (optional)")}
      </div>
      <button className="rounded-lg px-4 py-2 text-sm text-white" style={{ background: "var(--accent)" }}
        onClick={() => post("profile", form).then(() => setMessage("Saved.")).catch((e) => setMessage(e.message))}>
        Save details
      </button>
      {message && <p role="status" className="text-sm">{message}</p>}
      {invoices.map((inv) => (
        <button key={inv.number} onClick={() => print(inv)} className="block text-sm underline">
          Invoice {inv.number}, {inv.date}
        </button>
      ))}
    </section>
  );
}

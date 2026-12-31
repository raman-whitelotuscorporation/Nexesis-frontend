"use client";

import { usePrice } from "@/lib/prices";
import Link from "next/link";
import { PLANS } from "@/components/MembershipModal";

export default function PricingPage() {
  const price = usePrice();
  return (
    <main className="mx-auto max-w-5xl px-4 py-24">
      <h1 className="text-center text-4xl font-bold">Simple pricing</h1>
      <p className="mt-3 text-center opacity-70">One price per workspace. Add token packs when you need more.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {PLANS.map((plan) => (
          <section key={plan.key} className="flex flex-col rounded-2xl border border-gray-500/30 p-6">
            <h2 className="text-lg font-semibold">{plan.name}</h2>
            <p className="my-4 text-4xl font-bold">{plan.key === "pro" ? price("pro") : plan.price} <span className="text-sm font-normal opacity-70">{plan.per}</span></p>
            <ul className="mb-6 flex-1 space-y-2 text-sm">{plan.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
            <Link href="/login" className="rounded-xl border border-gray-500/40 py-3 text-center font-semibold">Get started</Link>
          </section>
        ))}
      </div>
    </main>
  );
}

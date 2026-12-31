"use client";

import Link from "next/link";
import { useBilling } from "@/hooks/useBilling";

export default function UsageWarning() {
  const { usage } = useBilling();
  const used = usage?.tokens_percentage ?? 0;
  if (used < 80) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-sm" style={{ background: used >= 100 ? "#b91c1c" : "#b45309", color: "white" }}>
      <span>{used >= 100 ? "You have used all your AI tokens." : `You have used ${Math.floor(used)}% of your AI tokens.`}</span>
      <Link href="/settings?tab=billing" className="font-semibold underline">Buy tokens or upgrade</Link>
    </div>
  );
}

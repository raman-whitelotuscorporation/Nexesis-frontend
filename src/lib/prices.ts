"use client";

import { useEffect, useState } from "react";
import { BASE_URL } from "@/lib/api";

export function usePrice() {
  const [prices, setPrices] = useState<Record<string, number>>({});
  useEffect(() => {
    fetch(`${BASE_URL}/api/billing/catalog`)
      .then((r) => (r.ok ? r.json() : {}))
      .then(setPrices)
      .catch(() => setPrices({}));
  }, []);
  return (key: string) => (prices[key] ? `₹${(prices[key] / 100).toLocaleString("en-IN")}` : "—");
}

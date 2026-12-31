"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import {
  fetchSubscription,
  fetchUsage,
  fetchPaymentHistory,
} from "@/lib/api";

export function useBilling() {
  const { authState, user } = useAuth();
  const enabled = authState === "authenticated";

  const subscriptionQuery = useQuery({
    queryKey: ["billing", "subscription", user?.user_id ?? ""],
    queryFn: fetchSubscription,
    enabled,
    staleTime: 30_000,
  });

  const usageQuery = useQuery({
    queryKey: ["billing", "usage", user?.user_id ?? ""],
    queryFn: fetchUsage,
    enabled: enabled && subscriptionQuery.data?.has_subscription,
    staleTime: 60_000,
  });

  const paymentsQuery = useQuery({
    queryKey: ["billing", "payments", user?.user_id ?? ""],
    queryFn: () => fetchPaymentHistory(20, 0),
    enabled: enabled && subscriptionQuery.data?.has_subscription,
    staleTime: 60_000,
  });

  const subscription = subscriptionQuery.data?.subscription ?? null;
  const hasSubscription = subscriptionQuery.data?.has_subscription ?? false;
  const usage = usageQuery.data?.usage ?? null;
  const payments = paymentsQuery.data?.payments ?? [];

  // Stripe status
  const isTrialing = subscription?.status === "trialing";
  const trialEndsAt = subscription?.trial_ends_at ? new Date(subscription.trial_ends_at) : null;
  const trialDaysLeft = trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  // Status helpers
  const isActive = subscription?.status === "active";
  const isCanceled = subscription?.status === "canceled" || subscription?.cancel_at_period_end;
  const isPastDue = subscription?.status === "past_due";

  // Redirect to Stripe Checkout
  return {
    subscription, hasSubscription, usage, payments,
    isLoading: subscriptionQuery.isLoading,
    isUsageLoading: usageQuery.isLoading,
    isPaymentsLoading: paymentsQuery.isLoading,
    isTrialing, trialEndsAt, trialDaysLeft, isActive, isCanceled, isPastDue,
  };
}

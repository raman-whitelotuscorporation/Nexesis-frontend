export type BillingCycle = "monthly" | "yearly";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "expired" | "incomplete";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface PlanPrice {
  id: number;
  billing_cycle: BillingCycle;
  currency: string;
  amount_cents: number;
  amount_display: string;
}

export interface Plan {
  id: number;
  plan_key: string;
  name: string;
  description: string | null;
  max_users: number;
  daily_document_limit: number | null;
  monthly_token_limit: number | null;
  storage_limit_mb: number | null;
  features: Record<string, boolean>;
  prices: PlanPrice[];
  display_order: number;
}

export interface Subscription {
  id: number;
  plan_key: string;
  plan_name: string;
  status: SubscriptionStatus;
  billing_cycle: BillingCycle | null;
  currency: string | null;
  amount_cents: number | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  paid_until: string | null;
  canceled_at: string | null;
  max_users: number;
  daily_document_limit: number | null;
  monthly_token_limit: number | null;
  storage_limit_mb: number | null;
  features: Record<string, boolean>;
}

export interface Usage {
  period_start: string;
  period_end: string;
  tokens_used: number;
  tokens_limit: number | null;
  tokens_percentage: number;
  documents_today: number;
  documents_daily_limit: number | null;
  documents_percentage: number;
  daily_reset_at: string | null;
  storage_used_bytes: number;
  storage_used_display: string;
  storage_limit_bytes: number | null;
  storage_limit_display: string | null;
  storage_percentage: number;
  users_count: number;
  users_limit: number;
  users_percentage: number;
}

export interface Payment {
  id: number;
  amount_cents: number;
  amount_display: string;
  currency: string;
  status: PaymentStatus;
  description: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface SubscriptionResponse {
  subscription: Subscription;
  has_subscription: boolean;
  message?: string;
}

export interface UsageResponse {
  usage: Usage;
  subscription: Subscription;
}

export interface PaymentHistoryResponse {
  payments: Payment[];
  total_count: number;
}

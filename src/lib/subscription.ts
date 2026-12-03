import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Subscriptions are owned by the main site (mindlarp.com) and stored on
 * `public.users.billing` in the shared Supabase project. The chat matches the
 * signed-in user to the site account by verified email and mirrors the plan's
 * daily request limit. No subscription data is written from the chat.
 */

interface PlanDef {
  name: string;
  dailyLimit: number;
  limitEnv: string;
}

const PLANS: Record<string, PlanDef> = {
  pro: { name: 'Pro', dailyLimit: 500, limitEnv: 'INFERENCE_DAILY_REQUEST_LIMIT_PRO' },
  plus: { name: 'Plus', dailyLimit: 2500, limitEnv: 'INFERENCE_DAILY_REQUEST_LIMIT_PLUS' },
  studio: { name: 'Studio', dailyLimit: 10000, limitEnv: 'INFERENCE_DAILY_REQUEST_LIMIT_STUDIO' },
};

const FREE_PLAN_NAME = 'Developer';

function freeDailyLimit(): number {
  return Number(process.env.INFERENCE_DAILY_REQUEST_LIMIT_FREE || 50);
}

function planDailyLimit(plan: PlanDef): number {
  return Number(process.env[plan.limitEnv] || plan.dailyLimit);
}

interface Billing {
  status?: string;
  planId?: string;
  priceId?: string;
  currentPeriodEnd?: string;
}

export interface Subscription {
  active: boolean;
  planId: string | null;
  planName: string;
  dailyLimit: number;
  currentPeriodEnd: string | null;
}

function isSubscriptionActive(billing: Billing, now = Date.now()): boolean {
  if (!['active', 'trialing'].includes(billing.status ?? '')) return false;
  return Boolean(billing.currentPeriodEnd && Date.parse(billing.currentPeriodEnd) > now);
}

/** Read the site billing record for an email; falls back to the free plan. */
export async function loadSubscription(email: string | undefined): Promise<Subscription> {
  const free: Subscription = {
    active: false,
    planId: null,
    planName: FREE_PLAN_NAME,
    dailyLimit: freeDailyLimit(),
    currentPeriodEnd: null,
  };
  if (!email) return free;

  const admin = createAdminClient();
  // The site table may be absent (e.g. the local chat-only stack); treat any
  // failure as "no paid plan" rather than blocking the chat.
  // Escape LIKE wildcards so an email containing % or _ cannot match another
  // user's billing record (case-insensitive exact match).
  const escapedEmail = email.replace(/[\\%_]/g, (char) => `\\${char}`);
  const { data, error } = await admin
    .schema('mindlarp')
    .from('users')
    .select('billing')
    .ilike('email', escapedEmail)
    .maybeSingle();
  if (error || !data) return free;

  const billing = (data.billing ?? {}) as Billing;
  if (!isSubscriptionActive(billing)) return free;

  const planId = billing.planId || billing.priceId || null;
  const plan = planId ? PLANS[planId] : undefined;
  return {
    active: true,
    planId,
    planName: plan?.name ?? 'Subscription',
    dailyLimit: plan ? planDailyLimit(plan) : freeDailyLimit(),
    currentPeriodEnd: billing.currentPeriodEnd ?? null,
  };
}

function startOfUtcDay(now = new Date()): string {
  return `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

/** Number of chat requests the user has already made today (UTC). */
export async function countRequestsToday(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { count, error } = await admin
    .schema('chat')
    .from('usage_events')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfUtcDay());
  if (error) return 0;
  return count ?? 0;
}

export interface QuotaStatus {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  subscription: Subscription;
}

export async function getQuotaStatus(
  userId: string,
  email: string | undefined,
): Promise<QuotaStatus> {
  const [subscription, used] = await Promise.all([
    loadSubscription(email),
    countRequestsToday(userId),
  ]);
  const limit = subscription.dailyLimit;
  return {
    allowed: used < limit,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    subscription,
  };
}

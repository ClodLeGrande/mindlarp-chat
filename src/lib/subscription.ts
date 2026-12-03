import 'server-only';

import { callMainSite } from '@/lib/main-site-bridge';
import { createAdminClient } from '@/lib/supabase/admin';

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

/** Subscription is read from the canonical account through the main-site bridge. */
export async function loadSubscription(email: string | undefined): Promise<Subscription> {
  const free: Subscription = {
    active: false,
    planId: null,
    planName: FREE_PLAN_NAME,
    dailyLimit: freeDailyLimit(),
    currentPeriodEnd: null,
  };
  if (!email) return free;

  try {
    const { billing } = await callMainSite<{ billing: Billing }>({ action: 'subscription' });
    if (!isSubscriptionActive(billing ?? {})) return free;
    const planId = billing.planId || billing.priceId || null;
    const plan = planId ? PLANS[planId] : undefined;
    return {
      active: true,
      planId,
      planName: plan?.name ?? 'Subscription',
      dailyLimit: plan ? planDailyLimit(plan) : freeDailyLimit(),
      currentPeriodEnd: billing.currentPeriodEnd ?? null,
    };
  } catch {
    return free;
  }
}

function startOfUtcDay(now = new Date()): string {
  return `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

/** Combined API and chat requests used today (UTC). */
export async function countRequestsToday(userId: string): Promise<number> {
  const admin = createAdminClient();
  const [chatUsage, apiUsage] = await Promise.all([
    admin.schema('chat').from('usage_events').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).gte('created_at', startOfUtcDay()),
    callMainSite<{ count: number }>({ action: 'count_usage_today' }).catch(() => ({ count: 0 })),
  ]);
  if (chatUsage.error) throw new Error(chatUsage.error.message);
  return (chatUsage.count ?? 0) + (apiUsage.count ?? 0);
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

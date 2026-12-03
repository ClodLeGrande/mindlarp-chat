import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { requireUser } from '@/lib/auth';
import { loadSubscription } from '@/lib/subscription';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'Billing' };

type BillingRecord = {
  status?: string;
  planId?: string;
  priceId?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
};

export default async function BillingPage() {
  const { user } = await requireUser();
  const siteUserId = user.app_metadata?.mindlarp_site_user_id;
  if (typeof siteUserId !== 'string' || !siteUserId) redirect('/');
  const admin = createAdminClient();
  const [{ data: account, error }, subscription] = await Promise.all([
    admin.schema('mindlarp').from('users').select('billing').eq('id', siteUserId).maybeSingle(),
    loadSubscription(user.email),
  ]);
  if (error) throw new Error(error.message);
  const billing = (account?.billing ?? {}) as BillingRecord;
  const mainSite = process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com';
  const endDate = billing.currentPeriodEnd ? new Date(billing.currentPeriodEnd) : null;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
        <p className="label mb-2">Account</p>
        <h1 className="mb-2 font-display text-4xl">Plan & billing</h1>
        <p className="mb-8 max-w-xl text-sm text-muted">Subscription information is read from the same account record used by MindLarp API and chat.</p>
        <section className="rounded-lg border border-line bg-raised p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="label mb-2">Current plan</p>
              <h2 className="font-display text-3xl">{subscription.planName}</h2>
              <p className="mt-2 text-sm text-muted">{subscription.active ? 'Your subscription is active.' : 'You are currently using the free plan.'}</p>
            </div>
            <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">{subscription.active ? 'Active' : 'Free'}</span>
          </div>
          {endDate && <p className="mt-5 border-t border-line pt-4 text-sm text-muted">Current period ends {endDate.toLocaleDateString()}.</p>}
          {billing.cancelAtPeriodEnd && <p className="mt-2 text-sm text-muted">Cancellation is scheduled at the end of the current period.</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={`${mainSite.replace(/\/$/, '')}/billing/manage`} className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper">Manage payment method and plans ↗</a>
            <Link href="/usage" className="rounded-md border border-line px-4 py-2 text-sm hover:bg-surface">View usage</Link>
          </div>
        </section>
        <p className="mt-4 text-xs text-muted">Payment checkout and payment-method changes are still handled by the secure billing service on mindlarp.com. Your plan and status are displayed here.</p>
      </div>
    </div>
  );
}

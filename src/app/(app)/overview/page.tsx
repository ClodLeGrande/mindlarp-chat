import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getQuotaStatus } from '@/lib/subscription';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatNumber } from '@/lib/utils';

export const metadata: Metadata = { title: 'Workspace overview' };

function countActiveKeys(keys: { revoked_at: string | null; expires_at: string | null }[]) {
  const now = Date.now();
  return keys.filter((key) => !key.revoked_at && (!key.expires_at || Date.parse(key.expires_at) > now)).length;
}

const shortcuts = [
  { href: '/api-keys', title: 'API keys', description: 'Create, inspect and revoke API credentials.' },
  { href: '/usage', title: 'Usage & analytics', description: 'Review requests, tokens and model activity.' },
  { href: '/billing', title: 'Plan & billing', description: 'View your subscription and payment status.' },
  { href: '/settings', title: 'Account settings', description: 'Manage your profile and chat preferences.' },
];

export default async function OverviewPage() {
  const { user } = await requireUser();
  const siteUserId = user.app_metadata?.mindlarp_site_user_id;
  if (typeof siteUserId !== 'string' || !siteUserId) redirect('/');
  const admin = createAdminClient();
  const [quota, keysResult] = await Promise.all([
    getQuotaStatus(user.id, user.email),
    admin.schema('mindlarp').from('api_keys').select('id, revoked_at, expires_at').eq('user_id', siteUserId),
  ]);
  if (keysResult.error) throw new Error(keysResult.error.message);
  const activeKeys = countActiveKeys(keysResult.data ?? []);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">
        <p className="label mb-2">MindLarp workspace</p>
        <h1 className="font-display text-4xl">Overview</h1>
        <p className="mt-2 mb-8 text-sm text-muted">Your account, API and subscription in one place.</p>
        <section className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-line bg-raised p-4">
            <p className="label mb-2">Current plan</p>
            <p className="font-display text-2xl">{quota.subscription.planName}</p>
            <p className="mt-1 text-xs text-muted">{quota.subscription.active ? 'Active subscription' : 'Free plan'}</p>
          </div>
          <div className="rounded-lg border border-line bg-raised p-4">
            <p className="label mb-2">Requests today</p>
            <p className="font-display text-2xl tabular-nums">{formatNumber(quota.used)} / {formatNumber(quota.limit)}</p>
            <p className="mt-1 text-xs text-muted">{formatNumber(quota.remaining)} remaining</p>
          </div>
          <div className="rounded-lg border border-line bg-raised p-4">
            <p className="label mb-2">Active API keys</p>
            <p className="font-display text-2xl tabular-nums">{activeKeys}</p>
            <p className="mt-1 text-xs text-muted">Maximum 10 active keys</p>
          </div>
        </section>
        <div className="grid gap-3 sm:grid-cols-2">
          {shortcuts.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-lg border border-line bg-raised p-5 transition-colors hover:border-accent/50">
              <h2 className="text-sm font-semibold">{item.title}</h2>
              <p className="mt-1 text-sm text-muted">{item.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

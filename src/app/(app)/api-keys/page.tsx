import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ApiKeysPanel } from '@/components/api-keys/api-keys-panel';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'API keys' };

type ApiKeyRecord = {
  id: string; name: string; prefix: string; last_four: string; scopes: string[];
  expires_at: string | null; created_at: string; last_used_at: string | null; revoked_at: string | null;
};

function withKeyStatus(keys: ApiKeyRecord[]) {
  const now = Date.now();
  return keys.map((key) => ({
    ...key,
    active: !key.revoked_at && (!key.expires_at || Date.parse(key.expires_at) > now),
  }));
}

export default async function ApiKeysPage() {
  const { user } = await requireUser();
  const siteUserId = user.app_metadata?.mindlarp_site_user_id;
  if (typeof siteUserId !== 'string' || !siteUserId) redirect('/');

  const admin = createAdminClient();
  const { data, error } = await admin
    .schema('mindlarp')
    .from('api_keys')
    .select('id, name, prefix, last_four, scopes, expires_at, created_at, last_used_at, revoked_at')
    .eq('user_id', siteUserId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Could not load API keys: ${error.message}`);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
        <p className="label mb-2">Developer workspace</p>
        <h1 className="mb-2 font-display text-4xl">API keys</h1>
        <p className="mb-8 max-w-xl text-sm text-muted">
          Create and revoke keys for the MindLarp API. These are the same keys used by your former console.
        </p>
        <ApiKeysPanel keys={withKeyStatus(data ?? [])} />
      </div>
    </div>
  );
}

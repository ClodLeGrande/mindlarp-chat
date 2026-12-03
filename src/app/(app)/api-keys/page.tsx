import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ApiKeysPanel } from '@/components/api-keys/api-keys-panel';
import { requireUser } from '@/lib/auth';
import { callMainSite } from '@/lib/main-site-bridge';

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
  await requireUser();
  const { keys } = await callMainSite<{ keys: ApiKeyRecord[] }>({ action: 'list_api_keys' });

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
        <p className="label mb-2">Developer workspace</p>
        <h1 className="mb-2 font-display text-4xl">API keys</h1>
        <p className="mb-8 max-w-xl text-sm text-muted">
          Create and revoke keys for the MindLarp API. These are the same keys used by your former console.
        </p>
        <ApiKeysPanel keys={withKeyStatus(keys ?? [])} />
      </div>
    </div>
  );
}

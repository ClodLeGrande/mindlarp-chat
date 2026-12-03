'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createSiteApiKey, revokeSiteApiKey } from '@/lib/actions/api-keys';

type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  last_four: string;
  scopes: string[];
  expires_at: string | null;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

export function ApiKeysPanel({ keys }: { keys: ApiKey[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['models:read', 'inference:write']);
  const [expiration, setExpiration] = useState('never');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggleScope(scope: string) {
    setScopes((current) => current.includes(scope)
      ? current.filter((item) => item !== scope)
      : [...current, scope]);
  }

  function submit() {
    setError('');
    setSecret('');
    startTransition(async () => {
      const result = await createSiteApiKey(name, scopes, expiration);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setName('');
      setSecret(result.secret ?? '');
      router.refresh();
    });
  }

  function revoke(id: string) {
    setError('');
    startTransition(async () => {
      const result = await revokeSiteApiKey(id);
      if (!result.ok) setError(result.error);
      else window.location.reload();
    });
  }

  async function copySecret() {
    await navigator.clipboard.writeText(secret);
    setCopied(true);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-raised p-5">
        <h2 className="mb-1 text-sm font-semibold">Create API key</h2>
        <p className="mb-4 text-xs text-muted">The secret is shown only once. Store it somewhere safe.</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60}
            placeholder="Key name" className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-accent" />
          <select value={expiration} onChange={(event) => setExpiration(event.target.value)}
            className="h-10 rounded-md border border-line bg-surface px-3 text-sm">
            <option value="never">Never expires</option><option value="30">30 days</option>
            <option value="90">90 days</option><option value="365">1 year</option>
          </select>
        </div>
        <div className="my-4 flex flex-wrap gap-4 text-sm">
          {['models:read', 'inference:write'].map((scope) => (
            <label key={scope} className="flex items-center gap-2 text-muted">
              <input type="checkbox" checked={scopes.includes(scope)} onChange={() => toggleScope(scope)} />
              {scope}
            </label>
          ))}
        </div>
        <button type="button" disabled={pending} onClick={submit}
          className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper disabled:opacity-50">
          {pending ? 'Creating…' : 'Create key'}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        {secret && (
          <div className="mt-4 rounded-md border border-line bg-surface p-3">
            <p className="mb-2 text-xs text-muted">Copy this key now. It cannot be shown again.</p>
            <code className="block break-all text-xs">{secret}</code>
            <button type="button" onClick={copySecret} className="mt-2 text-xs font-medium text-accent">
              {copied ? 'Copied' : 'Copy key'}
            </button>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-lg border border-line">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">Your API keys <span className="ml-1 text-muted">({keys.length})</span></h2>
        </div>
        {keys.length === 0 ? <p className="p-5 text-sm text-muted">No API keys yet.</p> : (
          <div className="divide-y divide-line">
            {keys.map((key) => {
              const expired = Boolean(key.expires_at && Date.parse(key.expires_at) <= Date.now());
              const active = !key.revoked_at && !expired;
              return (
                <div key={key.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{key.name}</p>
                    <p className="mt-1 font-mono text-xs text-muted">{key.prefix}••••{key.last_four}</p>
                    <p className="mt-1 text-xs text-muted">{key.scopes.join(' · ')} · Created {new Date(key.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={active ? 'text-xs text-accent' : 'text-xs text-muted'}>{active ? 'Active' : key.revoked_at ? 'Revoked' : 'Expired'}</span>
                    {active && <button type="button" disabled={pending} onClick={() => revoke(key.id)}
                      className="text-xs text-danger hover:underline disabled:opacity-50">Revoke</button>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

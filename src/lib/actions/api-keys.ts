'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';

import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

type KeyActionResult = { ok: true; secret?: string } | { ok: false; error: string };

function canonicalUserId(user: { app_metadata?: Record<string, unknown> }): string {
  const id = user.app_metadata?.mindlarp_site_user_id;
  if (typeof id !== 'string' || !id) throw new Error('Your MindLarp identity is not linked. Sign in again through the main site.');
  return id;
}

export async function createSiteApiKey(
  name: string,
  requestedScopes: string[],
  expiration: string,
): Promise<KeyActionResult> {
  try {
    const { user } = await requireUser();
    const siteUserId = canonicalUserId(user);
    const cleanName = name.trim();
    const allowedScopes = ['models:read', 'inference:write'];
    const scopes = [...new Set(requestedScopes)].filter((scope) => allowedScopes.includes(scope));
    if (!cleanName || cleanName.length > 60) throw new Error('Name must contain 1–60 characters.');
    if (scopes.length === 0) throw new Error('Select at least one permission.');
    if (!['never', '30', '90', '365'].includes(expiration)) throw new Error('Choose a valid expiration.');

    const admin = createAdminClient();
    const { data: existing, error: listError } = await admin
      .schema('mindlarp')
      .from('api_keys')
      .select('id, revoked_at, expires_at')
      .eq('user_id', siteUserId);
    if (listError) throw new Error(listError.message);
    const active = (existing ?? []).filter((key) =>
      !key.revoked_at && (!key.expires_at || Date.parse(key.expires_at) > Date.now()),
    );
    if (active.length >= 10) throw new Error('You can have at most 10 active API keys.');

    const secret = `ml_sk_live_${randomBytes(32).toString('base64url')}`;
    const expiresAt = expiration === 'never'
      ? null
      : new Date(Date.now() + Number(expiration) * 86_400_000).toISOString();
    const { error } = await admin.schema('mindlarp').from('api_keys').insert({
      user_id: siteUserId,
      name: cleanName,
      hash: createHash('sha256').update(secret).digest('hex'),
      prefix: secret.slice(0, 15),
      last_four: secret.slice(-4),
      scopes,
      expires_at: expiresAt,
    });
    if (error) throw new Error(error.message);
    revalidatePath('/api-keys');
    return { ok: true, secret };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not create API key.' };
  }
}

export async function revokeSiteApiKey(id: string): Promise<KeyActionResult> {
  try {
    const { user } = await requireUser();
    const siteUserId = canonicalUserId(user);
    const admin = createAdminClient();
    const { data, error: findError } = await admin
      .schema('mindlarp')
      .from('api_keys')
      .select('id')
      .eq('id', id)
      .eq('user_id', siteUserId)
      .is('revoked_at', null)
      .maybeSingle();
    if (findError) throw new Error(findError.message);
    if (!data) throw new Error('API key not found or already revoked.');
    const { error } = await admin
      .schema('mindlarp')
      .from('api_keys')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', siteUserId);
    if (error) throw new Error(error.message);
    revalidatePath('/api-keys');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not revoke API key.' };
  }
}

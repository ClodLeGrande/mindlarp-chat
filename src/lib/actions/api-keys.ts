'use server';

import { revalidatePath } from 'next/cache';

import { callMainSite } from '@/lib/main-site-bridge';

type KeyActionResult = { ok: true; secret?: string } | { ok: false; error: string };

export async function createSiteApiKey(
  name: string,
  scopes: string[],
  expiration: string,
): Promise<KeyActionResult> {
  try {
    const result = await callMainSite<{ secret: string }>({
      action: 'create_api_key',
      name,
      scopes,
      expires: expiration,
    });
    revalidatePath('/api-keys');
    return { ok: true, secret: result.secret };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not create API key.' };
  }
}

export async function revokeSiteApiKey(id: string): Promise<KeyActionResult> {
  try {
    await callMainSite({ action: 'revoke_api_key', id });
    revalidatePath('/api-keys');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not revoke API key.' };
  }
}

import 'server-only';

import { createClient } from '@/lib/supabase/server';

type MainSiteResponse = Record<string, unknown>;

export async function callMainSite<T extends MainSiteResponse = MainSiteResponse>(
  payload: Record<string, unknown>,
): Promise<T> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw new Error('You are not signed in.');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionError || !accessToken) throw new Error('Your session expired. Sign in again.');

  const origin = (process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com').replace(/\/$/, '');
  const response = await fetch(`${origin}/api/chat-console`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof result.error === 'string' ? result.error : 'MindLarp account service is unavailable.';
    throw new Error(message);
  }
  return result as T;
}

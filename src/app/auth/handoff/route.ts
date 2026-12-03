import { NextResponse } from 'next/server';

import { sha256Hex } from '@/lib/crypto';
import { openSessionByEmail } from '@/lib/sso';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://mindlarp.com';
  const token = url.searchParams.get('token');
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const requestedReturn = url.searchParams.get('return_to') || '/';
  const returnTarget = new URL(requestedReturn, url.origin);
  const safeReturn = returnTarget.origin === url.origin && requestedReturn.startsWith('/') && !requestedReturn.startsWith('//') && !returnTarget.pathname.startsWith('/auth/handoff')
    ? returnTarget
    : new URL(`${basePath}/`, url.origin);
  const fail = () => NextResponse.redirect(new URL('/console?chat_sso=failed', origin));

  if (!token || token.length > 256) return fail();

  const admin = createAdminClient();
  const tokenHash = sha256Hex(token);

  const { data: handoff, error } = await admin
    .from('sso_handoffs')
    .update({ consumed_at: new Date().toISOString() })
    .eq('token_hash', tokenHash)
    .is('consumed_at', null)
    .gt('expires_at', new Date().toISOString())
    .select('email, display_name, site_user_id')
    .maybeSingle();

  if (error || !handoff?.site_user_id || !handoff.email) return fail();

  const session = await openSessionByEmail(handoff.email, {
    name: handoff.display_name,
    siteUserId: handoff.site_user_id,
  });
  if (!session.ok) return fail();

  await admin.from('sso_handoffs').delete().lt('expires_at', new Date().toISOString());
  return NextResponse.redirect(safeReturn, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export async function openSessionByEmail(
  email: string,
  profile: { name?: string; avatarUrl?: string; provider?: string; providerUserId?: string; siteUserId: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient();
  const normalized = email.trim().toLowerCase();
  if (!normalized || !profile.siteUserId) return { ok: false, error: 'Missing trusted site identity.' };

  let link = await admin.auth.admin.generateLink({ type: 'magiclink', email: normalized });
  if (link.error) {
    const { error: createError } = await admin.auth.admin.createUser({
      email: normalized,
      email_confirm: true,
      user_metadata: {
        full_name: profile.name ?? '',
        avatar_url: profile.avatarUrl ?? '',
        ...(profile.provider && profile.providerUserId
          ? { [`${profile.provider}_id`]: profile.providerUserId }
          : {}),
      },
    });
    if (createError) return { ok: false, error: createError.message };
    link = await admin.auth.admin.generateLink({ type: 'magiclink', email: normalized });
    if (link.error) return { ok: false, error: link.error.message };
  }

  const user = link.data.user;
  if (!user) return { ok: false, error: 'Supabase did not return the linked user.' };

  const supabase = await createClient();
  const existingSiteUserId = user.app_metadata?.mindlarp_site_user_id;
  if (existingSiteUserId && existingSiteUserId !== profile.siteUserId) {
    await supabase.auth.signOut();
    return { ok: false, error: 'This chat account is already linked to another console account.' };
  }

  const { data: identityLink, error: lookupError } = await admin
    .from('sso_identity_links')
    .select('auth_user_id')
    .eq('site_user_id', profile.siteUserId)
    .maybeSingle();
  if (lookupError) return { ok: false, error: lookupError.message };
  if (identityLink && identityLink.auth_user_id !== user.id) {
    await supabase.auth.signOut();
    return { ok: false, error: 'This console account is already linked to another chat account.' };
  }

  if (!identityLink) {
    const { error: insertError } = await admin.from('sso_identity_links').insert({
      site_user_id: profile.siteUserId,
      auth_user_id: user.id,
      email: normalized,
    });
    if (insertError) {
      const { data: racedLink } = await admin
        .from('sso_identity_links')
        .select('auth_user_id')
        .eq('site_user_id', profile.siteUserId)
        .maybeSingle();
      if (!racedLink || racedLink.auth_user_id !== user.id) {
        await supabase.auth.signOut();
        return { ok: false, error: 'This identity is already linked to another account.' };
      }
    }
  }

  const { error: metadataError } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: {
      ...user.app_metadata,
      mindlarp_site_user_id: profile.siteUserId,
    },
    user_metadata: {
      ...user.user_metadata,
      ...(profile.name ? { full_name: profile.name } : {}),
      ...(profile.avatarUrl ? { avatar_url: profile.avatarUrl } : {}),
      ...(profile.provider && profile.providerUserId
        ? { [`${profile.provider}_id`]: profile.providerUserId }
        : {}),
    },
  });
  if (metadataError) return { ok: false, error: metadataError.message };

  const hashedToken = link.data.properties?.hashed_token;
  if (!hashedToken) return { ok: false, error: 'Could not issue a session token.' };

  const { error } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: hashedToken });
  if (error) return { ok: false, error: error.message };

  return { ok: true };
}

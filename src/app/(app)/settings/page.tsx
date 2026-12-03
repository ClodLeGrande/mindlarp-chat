import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { GeneralForm } from '@/components/settings/general-form';
import { loadSettings } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'Settings' };

export default async function GeneralSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/sign-in');

  const settings = await loadSettings(user.id);
  const siteUserId = user.app_metadata?.mindlarp_site_user_id;
  if (typeof siteUserId === 'string') {
    const admin = createAdminClient();
    const { data: profile } = await admin.schema('public').from('users').select('display_name').eq('id', siteUserId).maybeSingle();
    if (profile?.display_name && !settings.display_name) settings.display_name = profile.display_name;
  }
  return <GeneralForm settings={settings} />;
}

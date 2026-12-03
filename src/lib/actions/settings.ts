'use server';

import { revalidatePath } from 'next/cache';

import { failure, type ActionResult } from '@/lib/action-result';
import { requireUser } from '@/lib/auth';
import type { ChatSettings } from '@/lib/types';
import { createAdminClient } from '@/lib/supabase/admin';

type SettingsPatch = Partial<
  Pick<
    ChatSettings,
    | 'display_name'
    | 'response_language'
    | 'theme'
    | 'default_model'
    | 'temperature'
    | 'max_tokens'
    | 'top_p'
    | 'system_prompt'
    | 'mode'
    | 'enabled_skills'
    | 'send_on_enter'
  >
>;

export async function updateSettings(patch: SettingsPatch): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .schema('chat')
      .from('settings')
      .upsert({ user_id: user.id, ...patch });
    if (error) throw new Error(error.message);
    if (typeof patch.display_name === 'string') {
      const siteUserId = user.app_metadata?.mindlarp_site_user_id;
      if (typeof siteUserId !== 'string' || !siteUserId) throw new Error('MindLarp account link is missing.');
      const admin = createAdminClient();
      const { data: profile, error: profileError } = await admin.schema('mindlarp').from('users')
        .update({ display_name: patch.display_name.trim(), updated_at: new Date().toISOString() })
        .eq('id', siteUserId).select('id').maybeSingle();
      if (profileError) throw new Error(profileError.message);
      if (!profile) throw new Error('The linked MindLarp account was not found.');
    }
    revalidatePath('/settings');
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Full account export: settings, projects, conversations, messages, skills. */
export async function exportAccountData(): Promise<ActionResult<string>> {
  try {
    const { supabase, user } = await requireUser();

    const [settings, projects, conversations, messages, skills, artifacts, usage] =
      await Promise.all([
        supabase.schema('chat').from('settings').select('*').eq('user_id', user.id),
        supabase.schema('chat').from('projects').select('*').eq('user_id', user.id),
        supabase.schema('chat').from('conversations').select('*').eq('user_id', user.id),
        supabase.schema('chat').from('messages').select('*').eq('user_id', user.id),
        supabase.schema('chat').from('skills').select('*').eq('user_id', user.id),
        supabase
          .schema('chat')
          .from('artifacts')
          .select('id, kind, title, mime_type, size_bytes, meta, created_at')
          .eq('user_id', user.id),
        supabase.schema('chat').from('usage_events').select('*').eq('user_id', user.id),
      ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      account: { id: user.id, email: user.email },
      settings: settings.data ?? [],
      projects: projects.data ?? [],
      conversations: conversations.data ?? [],
      messages: messages.data ?? [],
      skills: skills.data ?? [],
      artifacts: artifacts.data ?? [],
      usageEvents: usage.data ?? [],
    };

    return { ok: true, data: JSON.stringify(payload, null, 2) };
  } catch (error) {
    return failure(error);
  }
}

/** Delete all chat data for the signed-in user (account itself is kept). */
export async function deleteAllChatData(): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();

    for (const bucket of ['chat-attachments', 'chat-artifacts', 'chat-project-files']) {
      const { data: objects } = await supabase.storage.from(bucket).list(user.id, {
        limit: 1000,
      });
      // Objects may live in nested folders (conversation / project ids).
      const paths: string[] = [];
      for (const entry of objects ?? []) {
        if (entry.id === null) {
          const { data: nested } = await supabase.storage
            .from(bucket)
            .list(`${user.id}/${entry.name}`, { limit: 1000 });
          for (const child of nested ?? []) {
            paths.push(`${user.id}/${entry.name}/${child.name}`);
          }
        } else {
          paths.push(`${user.id}/${entry.name}`);
        }
      }
      if (paths.length > 0) {
        await supabase.storage.from(bucket).remove(paths);
      }
    }

    const tables = [
      'usage_events',
      'artifacts',
      'messages',
      'conversations',
      'project_files',
      'projects',
      'skills',
    ];
    for (const table of tables) {
      const { error } = await supabase.schema('chat').from(table).delete().eq('user_id', user.id);
      if (error) throw new Error(error.message);
    }

    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

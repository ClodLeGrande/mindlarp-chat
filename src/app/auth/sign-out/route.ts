import { NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  return NextResponse.redirect(new URL(`${basePath}/sign-in`, request.url), { status: 303 });
}

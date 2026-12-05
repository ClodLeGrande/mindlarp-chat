'use server';

import { redirect } from 'next/navigation';
import { callMainSite } from '@/lib/main-site-bridge';

export async function startCheckout(formData: FormData) {
  const planId = String(formData.get('planId') ?? '');
  if (!['pro', 'plus', 'studio'].includes(planId)) {
    redirect('/billing?checkout=invalid');
  }

  const result = await callMainSite<{ payUrl?: string }>({
    action: 'checkout',
    planId,
  });
  if (!result.payUrl || !/^https:\/\//.test(result.payUrl)) {
    redirect('/billing?checkout=unavailable');
  }
  redirect(result.payUrl);
}

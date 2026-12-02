import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';

import { SignUpForm } from '@/components/auth/auth-forms';

export const metadata: Metadata = { title: 'Create account' };

export default function SignUpPage() {
  if (process.env.MINDLARP_SSO_REQUIRED === 'true') {
    redirect(`${process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com'}/api/chat-sso`);
  }

  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}

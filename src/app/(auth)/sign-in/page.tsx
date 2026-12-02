import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';

import { SignInForm } from '@/components/auth/auth-forms';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignInPage() {
  if (process.env.MINDLARP_SSO_REQUIRED === 'true') {
    redirect(`${process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com'}/api/chat-sso`);
  }

  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}

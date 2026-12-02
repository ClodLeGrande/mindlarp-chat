import { redirect } from 'next/navigation';

export const metadata = { title: 'Continue with MindLarp' };

export default function SignInPage() {
  redirect(`${process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com'}/api/chat-sso`);
}

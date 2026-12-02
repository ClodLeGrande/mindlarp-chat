import { redirect } from 'next/navigation';

export const metadata = { title: 'Continue with MindLarp' };

export default function SignUpPage() {
  redirect(`${process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com'}/api/chat-sso`);
}

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/overview', '/projects', '/skills', '/api-keys', '/usage', '/billing', '/settings'];
const AUTH_PAGES = ['/sign-in', '/sign-up'];
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
const MAIN_SITE_ORIGIN = process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'https://mindlarp.com';

function stripBasePath(pathname: string) {
  if (BASE_PATH && (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`))) {
    return pathname.slice(BASE_PATH.length) || '/';
  }
  return pathname;
}

function appPath(pathname: string) {
  return `${BASE_PATH}${pathname === '/' ? '' : pathname}` || '/';
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  let refreshHeaders: Record<string, string> = {};
  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
  const legacyCookieNames = [...new Set(request.cookies.getAll()
    .map((cookie) => cookie.name)
    .filter((name) => name.startsWith(`sb-${projectRef}-auth-token`)))];
  const expireLegacyCookies = (target: NextResponse) => {
    for (const name of legacyCookieNames) {
      // Append a second Set-Cookie header for the parent domain. Do not use
      // response.cookies.set here: it can replace the host-only cookie with
      // the same name and silently discard the fresh chat session.
      target.headers.append(
        'Set-Cookie',
        `${name}=; Domain=.mindlarp.com; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax`,
      );
    }
  };
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Deliberately host-only cookies: chat auth must not leak to sibling apps.
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          refreshHeaders = { ...(headers ?? {}) };
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            const { domain: _ignoredDomain, ...hostOnlyOptions } = options ?? {};
            response.cookies.set(name, value, hostOnlyOptions);
          }
          for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  // Expire any pre-cutover parent-domain Supabase cookies even when no refresh was needed.
  expireLegacyCookies(response);
  const pathname = stripBasePath(request.nextUrl.pathname);

  const redirectWithCookies = (url: URL) => {
    const redirectResponse = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
    for (const [name, value] of Object.entries(refreshHeaders)) redirectResponse.headers.set(name, value);
    expireLegacyCookies(redirectResponse);
    return redirectResponse;
  };

  const isConversationRoute = pathname === '/' || /^\/[0-9a-f-]{36}$/i.test(pathname);
  const isProtectedRoute = isConversationRoute || PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  // Enable this gate only during the coordinated SSO cutover.
  const ssoRequired = process.env.MINDLARP_SSO_REQUIRED === 'true';
  const hasLinkedSiteIdentity = Boolean(user?.app_metadata?.mindlarp_site_user_id);
  if (ssoRequired && isProtectedRoute && !hasLinkedSiteIdentity) {
    const target = new URL('/api/chat-sso', MAIN_SITE_ORIGIN);
    const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    target.searchParams.set('return_to', requestedPath.startsWith('/') && !requestedPath.startsWith('//') ? requestedPath : '/');
    return redirectWithCookies(target);
  }

  if (user && AUTH_PAGES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = appPath('/');
    url.search = '';
    return redirectWithCookies(url);
  }

  return response;
}

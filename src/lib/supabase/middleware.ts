import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/projects', '/skills', '/usage', '/settings'];
const AUTH_PAGES = ['/sign-in', '/sign-up'];
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

function stripBasePath(pathname: string) {
  if (BASE_PATH && (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`))) {
    return pathname.slice(BASE_PATH.length) || '/';
  }
  return pathname;
}

function appPath(pathname: string) {
  return `${BASE_PATH}${pathname === '/' ? '' : pathname}` || '/';
}

function cookieDomain(): string | undefined {
  const domain = process.env.AUTH_COOKIE_DOMAIN?.trim();
  return domain || undefined;
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: cookieDomain() ? { domain: cookieDomain() } : undefined,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Refresh the session before making any auth-based redirect decision.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = stripBasePath(request.nextUrl.pathname);

  // Preserve any refreshed/cleared Supabase cookies when middleware redirects.
  const redirectWithCookies = (url: URL) => {
    const redirectResponse = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  };

  const isConversationRoute = pathname === '/' || /^\/[0-9a-f-]{36}$/i.test(pathname);
  const isProtectedRoute = isConversationRoute || PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = appPath('/sign-in');
    url.searchParams.set('next', pathname);
    return redirectWithCookies(url);
  }

  if (user && AUTH_PAGES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = appPath('/');
    url.search = '';
    return redirectWithCookies(url);
  }

  return response;
}

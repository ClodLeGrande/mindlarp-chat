import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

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

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  let refreshHeaders: Record<string, string> = {};

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('Supabase public environment is not configured.');
    return NextResponse.next({ request });
  }

  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  const legacyCookieNames = [...new Set(
    request.cookies
      .getAll()
      .map((cookie) => cookie.name)
      .filter((name) => name.startsWith(`sb-${projectRef}-auth-token`)),
  )];

  // Remove only the obsolete parent-domain cookie. The fresh host-only cookie
  // has the same name but a different scope and must remain untouched.
  const expireLegacyCookies = (target: NextResponse) => {
    for (const name of legacyCookieNames) {
      target.headers.append(
        'Set-Cookie',
        `${name}=; Domain=.mindlarp.com; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax`,
      );
    }
  };

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        refreshHeaders = { ...(headers ?? {}) };

        // Keep the refreshed cookie on this request so Server Components see
        // the same session that will be sent back to the browser.
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          const { domain: _ignoredDomain, ...hostOnlyOptions } = options ?? {};
          response.cookies.set(name, value, {
            ...hostOnlyOptions,
            path: '/',
            sameSite: 'lax',
            secure: request.nextUrl.protocol === 'https:',
          });
        }

        for (const [name, value] of Object.entries(headers ?? {})) {
          response.headers.set(name, value);
        }
      },
    },
  });

  // getClaims validates the JWT and lets @supabase/ssr refresh expired tokens.
  // Do not use getSession() as an authorization check.
  const { data: claimsData, error } = await supabase.auth.getClaims();
  if (error) {
    console.warn('Supabase session validation failed:', error.message);
  }

  expireLegacyCookies(response);

  const pathname = stripBasePath(request.nextUrl.pathname);
  if (claimsData?.claims && AUTH_PAGES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = appPath('/');
    url.search = '';

    const redirectResponse = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    for (const [name, value] of Object.entries(refreshHeaders)) {
      redirectResponse.headers.set(name, value);
    }
    expireLegacyCookies(redirectResponse);
    return redirectResponse;
  }

  return response;
}

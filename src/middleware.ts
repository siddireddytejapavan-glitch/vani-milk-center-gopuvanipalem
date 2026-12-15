import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyAdminJwtEdge } from '@/lib/jwtEdge';

const PRIVATE_API_PREFIXES = [
  '/api/admin',
  '/api/auth',
  '/api/orders',
  '/api/delivery',
  '/api/notifications',
  '/api/subscriptions',
  '/api/database',
  '/api/upload',
];

function isTrustedOrigin(origin: string, requestHost: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.host === requestHost) return true;

    const configuredSite = process.env.NEXT_PUBLIC_SITE_URL;
    if (configuredSite) {
      const siteHost = new URL(
        configuredSite.startsWith('http') ? configuredSite : `https://${configuredSite}`
      ).host;
      if (parsed.host === siteHost) return true;
    }

    // Allow Capacitor native mobile shells & localhost development origins
    if (
      origin === 'capacitor://localhost' ||
      origin === 'https://localhost' ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:')
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get('host') || request.nextUrl.host || '';
  const proto = request.headers.get('x-forwarded-proto');

  // Enforce HTTPS for non-local production traffic behind proxy
  const isLocalHost =
    host.startsWith('localhost') ||
    host.startsWith('127.0.0.1') ||
    host.startsWith('[::1]');
  if (process.env.NODE_ENV === 'production' && proto === 'http' && !isLocalHost) {
    const httpsUrl = request.nextUrl.clone();
    httpsUrl.protocol = 'https:';
    return NextResponse.redirect(httpsUrl, 308);
  }

  // API traffic protection: CSRF origin check on mutating calls + strict no-store on private APIs
  if (pathname.startsWith('/api/')) {
    const method = request.method.toUpperCase();
    const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';

    if (isMutating) {
      const origin = request.headers.get('origin');
      const authHeader = request.headers.get('authorization');
      if (origin && !authHeader && !isTrustedOrigin(origin, host)) {
        return NextResponse.json(
          { error: 'Cross-origin request blocked by security policy.' },
          { status: 403 }
        );
      }
    }

    const res = NextResponse.next();
    if (PRIVATE_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.headers.set('Pragma', 'no-cache');
    }
    return res;
  }

  // Admin panel JWT authentication gate
  const token = request.cookies.get('dairy_admin_token')?.value;
  const session = token ? await verifyAdminJwtEdge(token) : null;

  if (
    pathname.startsWith('/admin') &&
    pathname !== '/admin/login' &&
    pathname !== '/admin/manifest.webmanifest'
  ) {
    if (!session) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      const res = NextResponse.redirect(loginUrl);
      if (token) {
        res.cookies.delete('dairy_admin_token');
      }
      return res;
    }
    const res = NextResponse.next();
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  if (pathname === '/admin/login' && session) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|images/|icons/).*)'],
};

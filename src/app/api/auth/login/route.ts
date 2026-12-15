import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { verifyPassword, signToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { logEvent } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const { email, password } = await request.json();

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json(
        { error: 'Please provide both email and password' },
        { status: 400 }
      );
    }

    const inputEmail = email.toLowerCase().trim();

    let user: {
      id: string;
      email: string;
      name: string;
      role: string;
      passwordHash: string;
    } | null = null;

    if (isDatabaseConfigured()) {
      try {
        user = await prisma.user.findUnique({
          where: { email: inputEmail },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            passwordHash: true,
          },
        });
      } catch (dbErr) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('Database lookup failed during admin login:', (dbErr as Error)?.message);
        }
      }
    }

    let isValid = false;
    let sessionUser = {
      id: 'admin-env',
      email: inputEmail,
      name: 'Shop Owner',
      role: 'ADMIN',
    };

    if (user && user.role === 'ADMIN') {
      isValid = await verifyPassword(password, user.passwordHash);
      if (isValid) {
        sessionUser = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      }
    } else {
      const envEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
      const envPasswordHash = process.env.ADMIN_PASSWORD_HASH || '';
      const envPassword =
        process.env.ADMIN_PASSWORD ||
        (process.env.NODE_ENV !== 'production' ? 'VANI@MILK' : '');

      const matchesEnvEmail =
        (envEmail && inputEmail === envEmail) ||
        (!envEmail && process.env.NODE_ENV !== 'production' && inputEmail === 'admin@vanimilk.local');

      if (matchesEnvEmail) {
        if (envPasswordHash) {
          isValid = await verifyPassword(password, envPasswordHash);
        } else if (envPassword) {
          isValid = password === envPassword;
        }
      }
    }

    if (!isValid) {
      logEvent('warn', 'admin.login_failed', { ip });
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    logEvent('info', 'admin.login_success', { userId: sessionUser.id });

    const token = signToken({
      userId: sessionUser.id,
      email: sessionUser.email,
      role: sessionUser.role,
      name: sessionUser.name,
    });

    const response = NextResponse.json({
      message: 'Logged in successfully',
      user: sessionUser,
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure:
        process.env.VERCEL === '1' ||
        request.headers.get('x-forwarded-proto') === 'https' ||
        request.url.startsWith('https://'),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

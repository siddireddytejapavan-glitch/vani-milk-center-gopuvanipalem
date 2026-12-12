import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import {
  DELIVERY_COOKIE_NAME,
  getScopedOrdersForBoy,
  signDeliveryCookie,
} from '@/lib/deliveryAuth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`deliv-login:${ip}`, 10, 15 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait 15 minutes.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: 'Database is currently unavailable.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const employeeId = String(body.employeeId || '').trim().toUpperCase();
    const password = String(body.password || '');

    if (!employeeId || !password) {
      return NextResponse.json(
        { error: 'Employee ID and password are required.' },
        { status: 400 }
      );
    }

    const boy = await prisma.deliveryBoy.findFirst({
      where: {
        employeeId: { equals: employeeId, mode: 'insensitive' },
        isActive: true,
      },
    });

    if (!boy || !boy.passwordHash) {
      return NextResponse.json(
        { error: 'Invalid Employee ID or account not yet activated.' },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, boy.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid Employee ID or password.' },
        { status: 401 }
      );
    }

    const orders = await getScopedOrdersForBoy(boy.id);
    const cookieVal = signDeliveryCookie({
      deliveryBoyId: boy.id,
      sessionVersion: 'password',
    });

    const res = NextResponse.json({
      authenticated: true,
      deliveryBoy: {
        id: boy.id,
        employeeId: boy.employeeId,
        name: boy.name,
        isOnShift: boy.isOnShift,
      },
      orders,
    });

    res.cookies.set({
      name: DELIVERY_COOKIE_NAME,
      value: cookieVal,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    });

    return res;
  } catch {
    return NextResponse.json({ error: 'Login failed.' }, { status: 500 });
  }
}

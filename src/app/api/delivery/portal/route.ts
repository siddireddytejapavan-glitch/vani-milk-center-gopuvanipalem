import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import {
  DELIVERY_COOKIE_NAME,
  getAuthenticatedDeliveryBoy,
  signDeliveryCookie,
} from '@/lib/deliveryAuth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

async function getScopedOrdersForBoy(deliveryBoyId: string) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  return prisma.order.findMany({
    where: {
      deliveryBoyId,
      status: { not: 'Cancelled' },
      OR: [
        { status: { in: ['Placed', 'Packed', 'Out for delivery'] } },
        { createdAt: { gte: startOfDay } },
      ],
    },
    select: {
      id: true,
      orderCode: true,
      customerName: true,
      customerPhone: true,
      address: true,
      customerLat: true,
      customerLng: true,
      shopLat: true,
      shopLng: true,
      status: true,
      placedAt: true,
      packedAt: true,
      outForDeliveryAt: true,
      deliveredAt: true,
      notes: true,
      // Explicitly omit totalAmount, subtotalAmount, deliveryCharge, and item prices
      items: {
        select: {
          id: true,
          productName: true,
          packSize: true,
          quantity: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function GET() {
  const boy = await getAuthenticatedDeliveryBoy();
  if (!boy) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const orders = await getScopedOrdersForBoy(boy.id);
  return NextResponse.json({
    authenticated: true,
    deliveryBoy: { id: boy.id, name: boy.name },
    orders,
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`deliv-token:${ip}`, 10, 10 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: 'Database not connected.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const tokenCode = String(body.tokenCode || '')
      .trim()
      .toUpperCase();

    if (!tokenCode || tokenCode.length < 4 || tokenCode.length > 16) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const boy = await prisma.deliveryBoy.findFirst({
      where: {
        tokenCode,
        tokenActive: true,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        tokenCode: true,
      },
    });

    if (!boy || !boy.tokenCode) {
      return NextResponse.json({ error: 'Invalid or inactive token' }, { status: 401 });
    }

    const orders = await getScopedOrdersForBoy(boy.id);
    const cookieVal = signDeliveryCookie({
      deliveryBoyId: boy.id,
      tokenCode: boy.tokenCode,
    });

    const res = NextResponse.json({
      authenticated: true,
      deliveryBoy: { id: boy.id, name: boy.name },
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
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('ENOTFOUND') || msg.includes('P1001') || msg.includes('Can\'t reach')) {
      return NextResponse.json(
        { error: 'Service temporarily unavailable. Please try again shortly.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to verify token' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set({
    name: DELIVERY_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}

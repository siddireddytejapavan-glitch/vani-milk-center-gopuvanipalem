import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`track:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const { id } = await params;
    const lookup = decodeURIComponent(id || '').trim();
    if (!lookup || lookup.length > 64) {
      return NextResponse.json({ error: 'Invalid order ID' }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { orderCode: { equals: lookup, mode: 'insensitive' } },
          { id: lookup },
        ],
      },
      select: {
        orderCode: true,
        status: true,
        placedAt: true,
        packedAt: true,
        outForDeliveryAt: true,
        deliveredAt: true,
        cancelledAt: true,
        distanceKm: true,
        deliveryCharge: true,
        isFirstOrder: true,
        subtotalAmount: true,
        totalAmount: true,
        items: {
          select: {
            id: true,
            productName: true,
            packSize: true,
            quantity: true,
            totalPrice: true,
          },
        },
        deliveryBoy: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Only expose delivery boy's first name and phone when Out for delivery
    const showDeliveryBoy =
      order.status === 'Out for delivery' && order.deliveryBoy;

    return NextResponse.json({
      order: {
        orderCode: order.orderCode,
        status: order.status,
        placedAt: order.placedAt,
        packedAt: order.packedAt,
        outForDeliveryAt: order.outForDeliveryAt,
        deliveredAt: order.deliveredAt,
        cancelledAt: order.cancelledAt,
        distanceKm: order.distanceKm,
        deliveryCharge: order.deliveryCharge,
        isFirstOrder: order.isFirstOrder,
        subtotalAmount: order.subtotalAmount,
        totalAmount: order.totalAmount,
        items: order.items,
        deliveryBoy: showDeliveryBoy
          ? {
              firstName: order.deliveryBoy!.name.split(' ')[0],
              phone: order.deliveryBoy!.phone,
            }
          : null,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('ENOTFOUND') || msg.includes('P1001') || msg.includes('Can\'t reach')) {
      return NextResponse.json(
        { error: 'Tracking service temporarily unavailable.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to load order status' },
      { status: 500 }
    );
  }
}

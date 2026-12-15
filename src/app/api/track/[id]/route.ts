import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getShopSettings } from '@/lib/catalog';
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
        estimatedMinutes: true,
        deliveryCharge: true,
        isFirstOrder: true,
        subtotalAmount: true,
        totalAmount: true,
        paymentMethod: true,
        paymentStatus: true,
        upiTransactionRef: true,
        paymentConfirmedAt: true,
        paymentVerificationNotes: true,
        shopLat: true,
        shopLng: true,
        customerLat: true,
        customerLng: true,
        deliveryLat: true,
        deliveryLng: true,
        deliveryUpdatedAt: true,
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

    const isActiveDelivery =
      order.status === 'Accepted' ||
      order.status === 'Picked up' ||
      order.status === 'Out for delivery';

    const shopSettings = await getShopSettings();

    const notifications = await prisma.notification.findMany({
      where: { targetRole: 'CUSTOMER', orderCode: order.orderCode },
      select: { id: true, title: true, body: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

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
        estimatedMinutes: order.estimatedMinutes,
        deliveryCharge: order.deliveryCharge,
        isFirstOrder: order.isFirstOrder,
        subtotalAmount: order.subtotalAmount,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        upiTransactionRef: order.upiTransactionRef,
        paymentConfirmedAt: order.paymentConfirmedAt,
        paymentVerificationNotes: order.paymentVerificationNotes,
        upiQrImageUrl: shopSettings.upiQrImageUrl || '/images/shop-upi-qr.jpg',
        upiId: shopSettings.upiId || '',
        upiRecipientName: shopSettings.upiRecipientName || shopSettings.shopName,
        shopLat: order.shopLat,
        shopLng: order.shopLng,
        customerLat: order.customerLat,
        customerLng: order.customerLng,
        // Live delivery boy coordinates strictly scoped to active delivery only
        deliveryLat: isActiveDelivery ? order.deliveryLat : null,
        deliveryLng: isActiveDelivery ? order.deliveryLng : null,
        deliveryUpdatedAt: isActiveDelivery ? order.deliveryUpdatedAt : null,
        items: order.items,
        deliveryBoy:
          isActiveDelivery && order.deliveryBoy
            ? {
                firstName: order.deliveryBoy.name.split(' ')[0],
                phone: order.deliveryBoy.phone,
              }
            : null,
        notifications,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('ENOTFOUND') || msg.includes('P1001') || msg.includes("Can't reach")) {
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

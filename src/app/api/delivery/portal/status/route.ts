import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedDeliveryBoy } from '@/lib/deliveryAuth';

export const dynamic = 'force-dynamic';

const FORWARD_FLOW = ['Placed', 'Packed', 'Out for delivery', 'Delivered'] as const;

export async function PATCH(request: Request) {
  try {
    const boy = await getAuthenticatedDeliveryBoy();
    if (!boy) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const orderId = String(body.orderId || '').trim();
    const nextStatus = String(body.status || '').trim();

    if (!orderId || !FORWARD_FLOW.includes(nextStatus as (typeof FORWARD_FLOW)[number])) {
      return NextResponse.json({ error: 'Invalid status update' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, deliveryBoyId: true },
    });

    if (!order || order.deliveryBoyId !== boy.id) {
      return NextResponse.json({ error: 'Order not assigned to you' }, { status: 403 });
    }

    const currentIdx = FORWARD_FLOW.indexOf(order.status as (typeof FORWARD_FLOW)[number]);
    const nextIdx = FORWARD_FLOW.indexOf(nextStatus as (typeof FORWARD_FLOW)[number]);

    if (currentIdx === -1 || nextIdx <= currentIdx) {
      return NextResponse.json(
        { error: 'Status can only move forward.' },
        { status: 400 }
      );
    }

    const now = new Date();
    const updateData: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'Packed') updateData.packedAt = now;
    if (nextStatus === 'Out for delivery') updateData.outForDeliveryAt = now;
    if (nextStatus === 'Delivered') updateData.deliveredAt = now;

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      select: {
        id: true,
        orderCode: true,
        status: true,
        packedAt: true,
        outForDeliveryAt: true,
        deliveredAt: true,
      },
    });

    return NextResponse.json({ order: updated });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update order status' },
      { status: 500 }
    );
  }
}

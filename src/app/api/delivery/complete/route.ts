import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { getAuthenticatedDeliveryBoy } from '@/lib/deliveryAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    const boy = admin ? null : await getAuthenticatedDeliveryBoy();
    if (!admin && !boy) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { orderId } = body;
    if (!orderId || typeof orderId !== 'string') {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, deliveryBoyId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (boy && existing.deliveryBoyId !== boy.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { status: 'Delivered', deliveredAt: new Date() },
    });

    return NextResponse.json({ order: updatedOrder });
  } catch {
    return NextResponse.json({ error: 'Failed to complete delivery' }, { status: 500 });
  }
}

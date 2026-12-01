import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { getAuthenticatedDeliveryBoy } from '@/lib/deliveryAuth';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  const boy = admin ? null : await getAuthenticatedDeliveryBoy();
  if (!admin && !boy) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    if (boy && order.deliveryBoyId !== boy.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: 'Failed to load order' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  const boy = admin ? null : await getAuthenticatedDeliveryBoy();
  if (!admin && !boy) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const existing = await prisma.order.findUnique({
      where: { id },
      select: { id: true, deliveryBoyId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    if (boy && existing.deliveryBoyId !== boy.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {
      deliveryUpdatedAt: new Date(),
    };
    if (typeof body.deliveryLat === 'number' && Number.isFinite(body.deliveryLat)) {
      updateData.deliveryLat = body.deliveryLat;
    }
    if (typeof body.deliveryLng === 'number' && Number.isFinite(body.deliveryLng)) {
      updateData.deliveryLng = body.deliveryLng;
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ success: true, order: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update delivery location' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { getAuthenticatedDeliveryBoy } from '@/lib/deliveryAuth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  const boy = admin ? null : await getAuthenticatedDeliveryBoy();

  const { searchParams } = new URL(request.url);
  const orderCode = searchParams.get('orderCode')?.trim();

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ notifications: [] });
  }

  try {
    if (admin) {
      const notifications = await prisma.notification.findMany({
        where: { targetRole: 'ADMIN' },
        orderBy: { createdAt: 'desc' },
        take: 25,
      });
      return NextResponse.json({ notifications });
    }

    if (boy) {
      const notifications = await prisma.notification.findMany({
        where: { targetRole: 'DELIVERY_BOY', targetId: boy.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      return NextResponse.json({ notifications });
    }

    if (orderCode) {
      const notifications = await prisma.notification.findMany({
        where: { targetRole: 'CUSTOMER', orderCode },
        orderBy: { createdAt: 'desc' },
        take: 15,
      });
      return NextResponse.json({ notifications });
    }

    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  } catch {
    return NextResponse.json({ notifications: [] });
  }
}

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  const boy = admin ? null : await getAuthenticatedDeliveryBoy();
  if (!admin && !boy) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ success: true });
  }

  try {
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id : null;
    if (id) {
      await prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });
    } else if (admin) {
      await prisma.notification.updateMany({
        where: { targetRole: 'ADMIN', isRead: false },
        data: { isRead: true },
      });
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to mark read' }, { status: 500 });
  }
}

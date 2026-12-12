import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (['ACTIVE', 'PAUSED', 'CANCELLED'].includes(body.status)) {
      data.status = body.status;
    }
    if (['PENDING', 'PAID'].includes(body.paymentStatus)) {
      data.paymentStatus = body.paymentStatus;
    }
    if (typeof body.dailyQtyLabel === 'string' && body.dailyQtyLabel.trim()) {
      data.dailyQtyLabel = body.dailyQtyLabel.trim();
    }
    if (typeof body.deliverySlot === 'string' && body.deliverySlot.trim()) {
      data.deliverySlot = body.deliverySlot.trim();
    }
    if (typeof body.monthlyAmount === 'number' && body.monthlyAmount >= 0) {
      data.monthlyAmount = body.monthlyAmount;
    }

    const updated = await prisma.milkSubscription.update({
      where: { id },
      data,
    });

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'UPDATE_SUBSCRIPTION',
      entityType: 'MilkSubscription',
      entityId: id,
      details: JSON.stringify(data),
    });

    return NextResponse.json({ subscription: updated });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update subscription.' },
      { status: 500 }
    );
  }
}

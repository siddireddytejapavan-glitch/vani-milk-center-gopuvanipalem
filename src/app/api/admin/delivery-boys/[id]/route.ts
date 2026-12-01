import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { generateDeliveryBoyToken } from '@/lib/orderCode';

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
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { action, name, phone, tokenActive, isActive } = body;

    const updateData: Record<string, unknown> = {};

    if (action === 'regenerate_token') {
      let tokenCode = generateDeliveryBoyToken();
      for (let i = 0; i < 10; i++) {
        const exists = await prisma.deliveryBoy.findUnique({
          where: { tokenCode },
          select: { id: true },
        });
        if (!exists) break;
        tokenCode = generateDeliveryBoyToken();
      }
      updateData.tokenCode = tokenCode;
      updateData.tokenActive = true;
      updateData.tokenCreatedAt = new Date();
    } else if (action === 'deactivate_token') {
      updateData.tokenActive = false;
    } else if (action === 'activate_token') {
      updateData.tokenActive = true;
    }

    if (typeof name === 'string' && name.trim()) {
      updateData.name = name.trim();
    }
    if (typeof phone === 'string' && phone.replace(/\D/g, '').length >= 10) {
      updateData.phone = phone.replace(/\D/g, '').slice(-10);
    }
    if (typeof tokenActive === 'boolean') {
      updateData.tokenActive = tokenActive;
    }
    if (typeof isActive === 'boolean') {
      updateData.isActive = isActive;
    }

    const updated = await prisma.deliveryBoy.update({
      where: { id },
      data: updateData,
      include: {
        _count: { select: { orders: true } },
      },
    });

    return NextResponse.json({ deliveryBoy: updated });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update delivery boy.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  try {
    const { id } = await params;
    await prisma.$transaction(async (tx) => {
      await tx.order.updateMany({
        where: { deliveryBoyId: id },
        data: { deliveryBoyId: null },
      });
      await tx.deliveryBoy.delete({ where: { id } });
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Failed to remove delivery boy.' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { generateDeliveryBoyToken } from '@/lib/orderCode';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ deliveryBoys: [] });
  }

  try {
    const deliveryBoys = await prisma.deliveryBoy.findMany({
      include: {
        _count: {
          select: { orders: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ deliveryBoys });
  } catch {
    return NextResponse.json({ deliveryBoys: [] });
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'Database is not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);

    if (!name) {
      return NextResponse.json({ error: 'Name is required.' }, { status: 400 });
    }
    if (phone.length < 10) {
      return NextResponse.json(
        { error: 'Valid 10-digit phone number is required.' },
        { status: 400 }
      );
    }

    let tokenCode = generateDeliveryBoyToken();
    for (let i = 0; i < 10; i++) {
      const exists = await prisma.deliveryBoy.findUnique({
        where: { tokenCode },
        select: { id: true },
      });
      if (!exists) break;
      tokenCode = generateDeliveryBoyToken();
    }

    const boy = await prisma.deliveryBoy.create({
      data: {
        name,
        phone,
        tokenCode,
        tokenActive: true,
        tokenCreatedAt: new Date(),
        isActive: true,
      },
      include: {
        _count: { select: { orders: true } },
      },
    });

    return NextResponse.json({ deliveryBoy: boy }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to add delivery boy.' },
      { status: 500 }
    );
  }
}

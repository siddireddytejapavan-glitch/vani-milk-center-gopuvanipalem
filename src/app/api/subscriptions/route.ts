import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
import { recordAuditLog } from '@/lib/audit';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ subscriptions: [] });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const where = status && status !== 'all' ? { status } : {};

    const subscriptions = await prisma.milkSubscription.findMany({
      where,
      include: {
        deliveries: {
          orderBy: { deliveryDate: 'desc' },
          take: 14,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ subscriptions });
  } catch {
    return NextResponse.json({ subscriptions: [] });
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`sub-create:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').replace(/\D/g, '').slice(-10);
    const address = String(body.address || '').trim();
    const milkType = String(body.milkType || 'Cow & Buffalo Milk').trim();
    const dailyQtyLabel = String(body.dailyQtyLabel || '1 Litre').trim();
    const deliverySlot = String(body.deliverySlot || 'Morning').trim();
    const startDate = body.startDate ? new Date(body.startDate) : new Date();
    const endDate = body.endDate ? new Date(body.endDate) : null;

    if (!customerName || customerPhone.length < 10 || !address) {
      return NextResponse.json(
        { error: 'Name, 10-digit phone, and address are required.' },
        { status: 400 }
      );
    }

    const admin = await getCurrentAdmin();
    // Calculate estimated monthly amount server-side based on daily quantity
    const qtyLitres =
      dailyQtyLabel.includes('500') ? 0.5 :
      dailyQtyLabel.includes('1.5') ? 1.5 :
      dailyQtyLabel.includes('2') ? 2 :
      dailyQtyLabel.includes('3') ? 3 : 1;
    const perLitre = 70;
    const slotsPerDay = deliverySlot.toLowerCase().includes('both') ? 2 : 1;
    const monthlyAmount = Math.round(qtyLitres * perLitre * slotsPerDay * 30);

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          subscription: {
            id: `SUB-${Date.now()}`,
            customerName,
            customerPhone,
            address,
            milkType,
            dailyQtyLabel,
            deliverySlot,
            monthlyAmount,
            status: 'ACTIVE',
            startDate,
            endDate,
          },
        },
        { status: 201 }
      );
    }

    const subscription = await prisma.milkSubscription.create({
      data: {
        customerName,
        customerPhone,
        address,
        milkType,
        dailyQtyLabel,
        deliverySlot,
        monthlyAmount,
        status: 'ACTIVE',
        paymentStatus: 'PENDING',
        startDate: isNaN(startDate.getTime()) ? new Date() : startDate,
        endDate: endDate && !isNaN(endDate.getTime()) ? endDate : null,
      },
    });

    await createNotification({
      targetRole: 'ADMIN',
      title: 'New Monthly Milk Subscription',
      body: `${customerName} (${customerPhone}) requested ${dailyQtyLabel} ${milkType} (${deliverySlot}).`,
    });

    if (admin) {
      await recordAuditLog({
        actorRole: 'ADMIN',
        actorId: admin.userId,
        action: 'CREATE_SUBSCRIPTION',
        entityType: 'MilkSubscription',
        entityId: subscription.id,
      });
    }

    return NextResponse.json({ subscription }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to save milk subscription.' },
      { status: 500 }
    );
  }
}

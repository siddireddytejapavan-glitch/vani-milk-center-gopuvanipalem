import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Duplicate-safe daily subscription delivery generation.
 * Can be called by Admin or Vercel Cron with CRON_SECRET header.
 */
export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!admin && !isCron) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activeSubs = await prisma.milkSubscription.findMany({
      where: {
        status: 'ACTIVE',
        startDate: { lte: new Date() },
        OR: [{ endDate: null }, { endDate: { gte: today } }],
      },
    });

    let createdCount = 0;
    for (const sub of activeSubs) {
      const slots = sub.deliverySlot.toLowerCase().includes('both')
        ? ['Morning', 'Evening']
        : [sub.deliverySlot || 'Morning'];

      for (const slot of slots) {
        const existing = await prisma.subscriptionDelivery.findUnique({
          where: {
            subscriptionId_deliveryDate_slot: {
              subscriptionId: sub.id,
              deliveryDate: today,
              slot,
            },
          },
        });
        if (!existing) {
          await prisma.subscriptionDelivery.create({
            data: {
              subscriptionId: sub.id,
              deliveryDate: today,
              slot,
              status: 'SCHEDULED',
            },
          });
          createdCount += 1;
        }
      }
    }

    return NextResponse.json({
      success: true,
      activeSubscriptions: activeSubs.length,
      generatedDeliveries: createdCount,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to generate subscription deliveries.' },
      { status: 500 }
    );
  }
}

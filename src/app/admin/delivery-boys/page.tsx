import React from 'react';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import DeliveryBoyManager, { type DeliveryBoyItem } from './DeliveryBoyManager';

export const dynamic = 'force-dynamic';

export default async function AdminDeliveryBoysPage() {
  let deliveryBoys: DeliveryBoyItem[] = [];
  if (isDatabaseConfigured()) {
    try {
      deliveryBoys = await prisma.deliveryBoy.findMany({
        include: {
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      deliveryBoys = [];
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <DeliveryBoyManager initialDeliveryBoys={deliveryBoys} />
    </div>
  );
}

import React from 'react';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import SubscriptionManager, { type SubscriptionItem } from './SubscriptionManager';

export const dynamic = 'force-dynamic';

export default async function AdminSubscriptionsPage() {
  let subscriptions: SubscriptionItem[] = [];

  if (isDatabaseConfigured()) {
    try {
      subscriptions = await prisma.milkSubscription.findMany({
        include: {
          deliveries: {
            orderBy: { deliveryDate: 'desc' },
            take: 7,
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      subscriptions = [];
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <SubscriptionManager initialSubscriptions={subscriptions} />
    </div>
  );
}

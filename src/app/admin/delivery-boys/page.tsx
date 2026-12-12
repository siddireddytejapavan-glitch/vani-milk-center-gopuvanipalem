import React from 'react';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import DeliveryBoyManager, { type DeliveryBoyItem } from './DeliveryBoyManager';

export const dynamic = 'force-dynamic';

export default async function AdminDeliveryBoysPage() {
  let deliveryBoys: DeliveryBoyItem[] = [];
  if (isDatabaseConfigured()) {
    try {
      const raw = await prisma.deliveryBoy.findMany({
        select: {
          id: true,
          employeeId: true,
          name: true,
          phone: true,
          assignedArea: true,
          tokenCode: true,
          tokenActive: true,
          tokenCreatedAt: true,
          isActive: true,
          isOnShift: true,
          passwordHash: true,
          _count: { select: { orders: true } },
          tokens: {
            where: { usedAt: null, revokedAt: null },
            select: { id: true, expiresAt: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          locations: {
            orderBy: { recordedAt: 'desc' },
            take: 1,
            select: { lat: true, lng: true, accuracyM: true, recordedAt: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      deliveryBoys = raw.map((b) => ({
        id: b.id,
        employeeId: b.employeeId,
        name: b.name,
        phone: b.phone,
        assignedArea: b.assignedArea,
        tokenCode: b.tokenCode,
        tokenActive: b.tokenActive,
        tokenCreatedAt: b.tokenCreatedAt,
        isActive: b.isActive,
        isOnShift: b.isOnShift,
        isActivated: Boolean(b.passwordHash),
        _count: b._count,
        pendingInvite: b.tokens[0] || null,
        lastLocation: b.locations[0] || null,
      }));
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

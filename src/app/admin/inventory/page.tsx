import React from 'react';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import InventoryManager from './InventoryManager';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryPage() {
  let items: Array<{
    id: string;
    packSize: string;
    price: number | null;
    stockQuantity: number;
    isAvailable: boolean;
    product: { id: string; name: string; isActive: boolean };
    inventory?: { lowStockThreshold: number; lastRestockedAt: string | Date | null } | null;
  }> = [];

  if (isDatabaseConfigured()) {
    try {
      items = await prisma.productVariant.findMany({
        include: {
          product: { select: { id: true, name: true, isActive: true } },
          inventory: true,
        },
        orderBy: { stockQuantity: 'asc' },
      });
    } catch {
      items = [];
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <InventoryManager initialItems={items} />
    </div>
  );
}

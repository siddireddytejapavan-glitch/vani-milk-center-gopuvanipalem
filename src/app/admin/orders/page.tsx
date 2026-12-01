import React from 'react';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getShopSettings, getAllProductsAndCategoriesForAdmin } from '@/lib/catalog';
import OrderManager from './OrderManager';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  let orders: unknown[] = [];
  let deliveryBoys: Array<{ id: string; name: string; phone: string; isActive: boolean }> = [];

  if (isDatabaseConfigured()) {
    try {
      const [dbOrders, dbBoys] = await Promise.all([
        prisma.order.findMany({
          include: {
            items: true,
            deliveryBoy: { select: { id: true, name: true, phone: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.deliveryBoy.findMany({
          where: { isActive: true },
          select: { id: true, name: true, phone: true, isActive: true },
          orderBy: { name: 'asc' },
        }),
      ]);
      orders = dbOrders;
      deliveryBoys = dbBoys;
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Orders fetch skipped:', error);
      }
    }
  }

  const [settings, catalogData] = await Promise.all([
    getShopSettings(),
    getAllProductsAndCategoriesForAdmin(),
  ]);

  return (
    <div className="max-w-7xl mx-auto">
      <OrderManager
        initialOrders={orders as React.ComponentProps<typeof OrderManager>['initialOrders']}
        shopName={settings.shopName}
        availableProducts={catalogData.products}
        deliveryBoys={deliveryBoys}
      />
    </div>
  );
}

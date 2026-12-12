import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format');

  if (!isDatabaseConfigured()) {
    const empty = {
      dailySales: 0,
      weeklySales: 0,
      monthlySales: 0,
      totalOrders: 0,
      deliveryChargesCollected: 0,
      freeDeliveryOrders: 0,
      subscriptionRevenue: 0,
      productWiseSales: [],
      deliveryBoyPerformance: [],
    };
    if (format === 'csv') {
      return new NextResponse('Metric,Value\nDaily Sales,0\nWeekly Sales,0\nMonthly Sales,0\n', {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="vani-milk-report.csv"',
        },
      });
    }
    return NextResponse.json(empty);
  }

  try {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [orders, subscriptions, boys] = await Promise.all([
      prisma.order.findMany({
        where: { status: { not: 'Cancelled' } },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.milkSubscription.findMany({
        where: { status: 'ACTIVE' },
      }),
      prisma.deliveryBoy.findMany({
        select: { id: true, name: true, employeeId: true },
      }),
    ]);

    let dailySales = 0;
    let weeklySales = 0;
    let monthlySales = 0;
    let deliveryChargesCollected = 0;
    let freeDeliveryOrders = 0;

    const productMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    const boyMap = new Map<
      string,
      { name: string; employeeId: string | null; assigned: number; delivered: number }
    >();
    boys.forEach((b) =>
      boyMap.set(b.id, {
        name: b.name,
        employeeId: b.employeeId,
        assigned: 0,
        delivered: 0,
      })
    );

    for (const o of orders) {
      const created = new Date(o.createdAt);
      if (created >= startOfDay) dailySales += o.totalAmount;
      if (created >= startOfWeek) weeklySales += o.totalAmount;
      if (created >= startOfMonth) monthlySales += o.totalAmount;
      deliveryChargesCollected += o.deliveryCharge || 0;
      if ((o.deliveryCharge || 0) === 0) freeDeliveryOrders += 1;

      for (const it of o.items) {
        const key = it.productName;
        const curr = productMap.get(key) || { name: key, quantity: 0, revenue: 0 };
        curr.quantity += it.quantity;
        curr.revenue += it.totalPrice;
        productMap.set(key, curr);
      }

      if (o.deliveryBoyId && boyMap.has(o.deliveryBoyId)) {
        const entry = boyMap.get(o.deliveryBoyId)!;
        entry.assigned += 1;
        if (o.status === 'Delivered') entry.delivered += 1;
      }
    }

    const subscriptionRevenue = subscriptions.reduce(
      (sum, s) => sum + (s.monthlyAmount || 0),
      0
    );

    const productWiseSales = Array.from(productMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );
    const deliveryBoyPerformance = Array.from(boyMap.values());

    if (format === 'csv') {
      const lines = [
        'Section,Item,Quantity,Amount (INR)',
        `Summary,Daily Sales,,${dailySales}`,
        `Summary,Weekly Sales,,${weeklySales}`,
        `Summary,Monthly Sales,,${monthlySales}`,
        `Summary,Delivery Charges Collected,,${deliveryChargesCollected}`,
        `Summary,Free Delivery Orders,${freeDeliveryOrders},0`,
        `Summary,Active Subscription Revenue,,${subscriptionRevenue}`,
        ...productWiseSales.map(
          (p) => `Product,"${p.name.replace(/"/g, '""')}",${p.quantity},${p.revenue}`
        ),
        ...deliveryBoyPerformance.map(
          (b) => `DeliveryBoy,"${b.name.replace(/"/g, '""')}",${b.delivered}/${b.assigned},`
        ),
      ];
      return new NextResponse(lines.join('\n'), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="vani-milk-report.csv"',
        },
      });
    }

    return NextResponse.json({
      dailySales,
      weeklySales,
      monthlySales,
      totalOrders: orders.length,
      deliveryChargesCollected,
      freeDeliveryOrders,
      subscriptionRevenue,
      productWiseSales,
      deliveryBoyPerformance,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to generate reports' },
      { status: 500 }
    );
  }
}

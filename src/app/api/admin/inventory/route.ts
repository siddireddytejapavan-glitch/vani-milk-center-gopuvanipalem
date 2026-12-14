import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ items: [] });
  }

  try {
    const variants = await prisma.productVariant.findMany({
      include: {
        product: { select: { id: true, name: true, isActive: true } },
        inventory: true,
      },
      orderBy: { stockQuantity: 'asc' },
    });
    return NextResponse.json({ items: variants });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const variantId = String(body.variantId || '');
    const stockQuantity = parseInt(String(body.stockQuantity), 10);
    const lowStockThreshold = parseInt(String(body.lowStockThreshold ?? 15), 10);

    if (!variantId || isNaN(stockQuantity) || stockQuantity < 0) {
      return NextResponse.json({ error: 'Valid variantId and stockQuantity required' }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const v = await tx.productVariant.update({
        where: { id: variantId },
        data: {
          stockQuantity,
          isAvailable: stockQuantity > 0,
        },
        include: { product: { select: { name: true } } },
      });

      await tx.inventory.upsert({
        where: { variantId },
        update: {
          quantityAvailable: stockQuantity,
          lowStockThreshold: isNaN(lowStockThreshold) ? 15 : lowStockThreshold,
          lastRestockedAt: new Date(),
        },
        create: {
          variantId,
          quantityAvailable: stockQuantity,
          lowStockThreshold: isNaN(lowStockThreshold) ? 15 : lowStockThreshold,
          lastRestockedAt: new Date(),
        },
      });

      return v;
    });

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'RESTOCK_INVENTORY',
      entityType: 'ProductVariant',
      entityId: variantId,
      details: `${updated.product.name} (${updated.packSize}) -> ${stockQuantity}`,
    });

    revalidateTag('catalog');
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/products');

    return NextResponse.json({ item: updated, variant: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update stock' }, { status: 500 });
  }
}

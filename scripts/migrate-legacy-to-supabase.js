const fs = require('fs');
const path = require('path');

// Load .env and .env.local so DIRECT_URL is populated for session-mode DDL
for (const envFile of ['.env', '.env.local']) {
  const fullPath = path.join(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    for (const line of fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(?:"([^"]*)"|(.*))$/);
      if (m) {
        process.env[m[1]] = m[2] ?? m[3] ?? '';
      }
    }
  }
}

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_URL || process.env.DATABASE_URL,
    },
  },
});

function makeOrderCode(index, createdAt) {
  const num = 1001 + index;
  return `VMC-${num}`;
}

async function applySqlStatements(sqlText) {
  // Split statements cleanly ignoring SQL line comments
  const cleaned = sqlText
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  const statements = cleaned
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    if (i % 10 === 0) {
      console.log(`   Running SQL ${i + 1}/${statements.length}...`);
    }
    try {
      await prisma.$executeRawUnsafe(stmt);
    } catch (err) {
      const msg = err?.message || String(err);
      if (msg.includes('already exists') || msg.includes('duplicate')) {
        continue;
      }
      console.error(`Failed statement #${i + 1}:`, stmt.slice(0, 120));
      throw err;
    }
  }
}

async function main() {
  console.log('1. Creating all 22 target tables & RLS policies if not present...');
  const migrationSql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '001_full_dairy_platform.sql'),
    'utf8'
  );
  await applySqlStatements(migrationSql);
  console.log('   Schema & RLS ensured.');

  console.log('2. Checking legacy tables for existing production data...');
  const existingTables = await prisma.$queryRawUnsafe(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
  );
  const tableSet = new Set(existingTables.map((t) => t.tablename));

  if (!tableSet.has('Product') && !tableSet.has('Order')) {
    console.log('   No legacy PascalCase tables found. Skipping data migration.');
    return;
  }

  const users = tableSet.has('User') ? await prisma.$queryRawUnsafe('SELECT * FROM "User"') : [];
  const categories = tableSet.has('Category') ? await prisma.$queryRawUnsafe('SELECT * FROM "Category"') : [];
  const products = tableSet.has('Product') ? await prisma.$queryRawUnsafe('SELECT * FROM "Product"') : [];
  const variants = tableSet.has('ProductVariant') ? await prisma.$queryRawUnsafe('SELECT * FROM "ProductVariant"') : [];
  const settings = tableSet.has('ShopSettings') ? await prisma.$queryRawUnsafe('SELECT * FROM "ShopSettings"') : [];
  const orders = tableSet.has('Order') ? await prisma.$queryRawUnsafe('SELECT * FROM "Order" ORDER BY "createdAt" ASC') : [];
  const orderItems = tableSet.has('OrderItem') ? await prisma.$queryRawUnsafe('SELECT * FROM "OrderItem"') : [];

  console.log(
    `   Found legacy rows -> User:${users.length}, Category:${categories.length}, Product:${products.length}, ProductVariant:${variants.length}, ShopSettings:${settings.length}, Order:${orders.length}, OrderItem:${orderItems.length}`
  );

  // Migrate Admin Users
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, passwordHash: u.passwordHash, role: u.role || 'ADMIN' },
      create: {
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: u.passwordHash,
        role: u.role || 'ADMIN',
        isActive: true,
        createdAt: u.createdAt || new Date(),
      },
    });
  }

  // Migrate Categories
  for (const c of categories) {
    await prisma.category.upsert({
      where: { id: c.id },
      update: { name: c.name, slug: c.slug, displayOrder: c.displayOrder ?? 0 },
      create: {
        id: c.id,
        name: c.name,
        slug: c.slug,
        displayOrder: c.displayOrder ?? 0,
        createdAt: c.createdAt || new Date(),
      },
    });
  }

  // Migrate Products
  for (const p of products) {
    await prisma.product.upsert({
      where: { id: p.id },
      update: {
        name: p.name,
        categoryId: p.categoryId,
        description: p.description,
        quality: p.quality || 'Fresh Farm Quality',
        imageUrl: p.imageUrl || '/images/default-dairy.jpg',
        isActive: Boolean(p.isActive),
        isFeatured: Boolean(p.isFeatured),
      },
      create: {
        id: p.id,
        name: p.name,
        categoryId: p.categoryId,
        description: p.description,
        quality: p.quality || 'Fresh Farm Quality',
        imageUrl: p.imageUrl || '/images/default-dairy.jpg',
        isActive: Boolean(p.isActive),
        isFeatured: Boolean(p.isFeatured),
        createdAt: p.createdAt || new Date(),
      },
    });
  }

  // Migrate ProductVariants + Inventory rows
  for (const v of variants) {
    await prisma.productVariant.upsert({
      where: { id: v.id },
      update: {
        productId: v.productId,
        packSize: v.packSize,
        unit: v.unit || 'piece',
        price: Number(v.price ?? 0),
        stockQuantity: Number(v.stockQuantity ?? 100),
        isAvailable: Boolean(v.isAvailable),
      },
      create: {
        id: v.id,
        productId: v.productId,
        packSize: v.packSize,
        unit: v.unit || 'piece',
        price: Number(v.price ?? 0),
        stockQuantity: Number(v.stockQuantity ?? 100),
        isAvailable: Boolean(v.isAvailable),
        createdAt: v.createdAt || new Date(),
      },
    });

    await prisma.inventory.upsert({
      where: { variantId: v.id },
      update: { quantityAvailable: Number(v.stockQuantity ?? 100) },
      create: {
        variantId: v.id,
        quantityAvailable: Number(v.stockQuantity ?? 100),
        lowStockThreshold: 15,
      },
    });
  }

  // Migrate ShopSettings
  for (const s of settings) {
    await prisma.shopSettings.upsert({
      where: { id: s.id || 'default-settings' },
      update: {
        shopName: s.shopName,
        phone: s.phone,
        whatsappNumber: s.whatsappNumber,
        address: s.address,
        openingHours: s.openingHours,
        googleMapsUrl: s.googleMapsUrl,
        logoUrl: s.logoUrl || '/images/shop-logo.svg',
        aboutDescription: s.aboutDescription,
        bannerText: s.bannerText,
        shopLat: typeof s.shopLat === 'number' ? s.shopLat : 16.4307,
        shopLng: typeof s.shopLng === 'number' ? s.shopLng : 81.1167,
      },
      create: {
        id: s.id || 'default-settings',
        shopName: s.shopName,
        phone: s.phone,
        whatsappNumber: s.whatsappNumber,
        address: s.address,
        openingHours: s.openingHours,
        googleMapsUrl: s.googleMapsUrl,
        logoUrl: s.logoUrl || '/images/shop-logo.svg',
        aboutDescription: s.aboutDescription,
        bannerText: s.bannerText,
        shopLat: typeof s.shopLat === 'number' ? s.shopLat : 16.4307,
        shopLng: typeof s.shopLng === 'number' ? s.shopLng : 81.1167,
      },
    });
  }

  // Migrate Orders + Customers
  for (let idx = 0; idx < orders.length; idx++) {
    const o = orders[idx];
    const cleanPhone = String(o.customerPhone || '').replace(/\D/g, '').slice(-10) || `00000000${idx}`;
    const customer = await prisma.customer.upsert({
      where: { phone: cleanPhone },
      update: { name: o.customerName },
      create: { name: o.customerName, phone: cleanPhone },
    });

    const existingOrder = await prisma.order.findUnique({ where: { id: o.id } });
    if (!existingOrder) {
      const deliveryCharge = Number(o.deliveryCharge ?? 0);
      const totalAmount = Number(o.totalAmount ?? 0);
      const subtotalAmount = Math.max(0, totalAmount - deliveryCharge);
      await prisma.order.create({
        data: {
          id: o.id,
          orderCode: makeOrderCode(idx, o.createdAt),
          customerId: customer.id,
          customerName: o.customerName,
          customerPhone: cleanPhone,
          address: o.address,
          notes: o.notes,
          subtotalAmount,
          deliveryCharge,
          totalAmount,
          customerLat: o.customerLat,
          customerLng: o.customerLng,
          shopLat: o.shopLat,
          shopLng: o.shopLng,
          deliveryLat: o.deliveryLat,
          deliveryLng: o.deliveryLng,
          deliveryUpdatedAt: o.deliveryUpdatedAt,
          status: o.status || 'Placed',
          isFunctionOrder: Boolean(o.isFunctionOrder),
          placedAt: o.createdAt || new Date(),
          createdAt: o.createdAt || new Date(),
        },
      });
    }
  }

  // Migrate OrderItems
  for (const item of orderItems) {
    const exists = await prisma.orderItem.findUnique({ where: { id: item.id } });
    if (!exists) {
      // Check foreign keys safely
      const prodExists = item.productId
        ? await prisma.product.findUnique({ where: { id: item.productId }, select: { id: true } })
        : null;
      const varExists = item.variantId
        ? await prisma.productVariant.findUnique({ where: { id: item.variantId }, select: { id: true } })
        : null;

      await prisma.orderItem.create({
        data: {
          id: item.id,
          orderId: item.orderId,
          productId: prodExists ? item.productId : null,
          variantId: varExists ? item.variantId : null,
          productName: item.productName,
          packSize: item.packSize,
          quantity: Number(item.quantity ?? 1),
          unitPrice: Number(item.unitPrice ?? 0),
          totalPrice: Number(item.totalPrice ?? 0),
        },
      });
    }
  }

  const [newUsers, newCats, newProds, newVars, newSettings, newOrders, newItems] = await Promise.all([
    prisma.user.count(),
    prisma.category.count(),
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.shopSettings.count(),
    prisma.order.count(),
    prisma.orderItem.count(),
  ]);

  console.log(
    `\n3. Verified new table counts -> admin_users:${newUsers}, product_categories:${newCats}, products:${newProds}, product_variants:${newVars}, shop_settings:${newSettings}, orders:${newOrders}, order_items:${newItems}`
  );
}

main()
  .catch((err) => {
    console.error('Migration error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

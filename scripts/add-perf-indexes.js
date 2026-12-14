const fs = require('fs');
const path = require('path');

for (const envFile of ['.env', '.env.local']) {
  const fullPath = path.join(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    for (const line of fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(?:"([^"]*)"|(.*))$/);
      if (m) process.env[m[1]] = m[2] ?? m[3] ?? '';
    }
  }
}

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL } },
});

async function main() {
  const indexes = [
    'CREATE INDEX IF NOT EXISTS products_active_featured_created_idx ON public.products (is_active, is_featured, created_at)',
    'CREATE INDEX IF NOT EXISTS product_variants_product_price_idx ON public.product_variants (product_id, price)',
    'CREATE INDEX IF NOT EXISTS orders_phone_created_idx ON public.orders (customer_phone, created_at)',
    'CREATE INDEX IF NOT EXISTS notifications_role_read_created_idx ON public.notifications (target_role, is_read, created_at)',
  ];
  for (const sql of indexes) {
    await prisma.$executeRawUnsafe(sql);
    console.log('Applied index:', sql);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

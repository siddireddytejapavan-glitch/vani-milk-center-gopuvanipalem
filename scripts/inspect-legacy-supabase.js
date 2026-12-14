const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const tables = await prisma.$queryRawUnsafe(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  );
  console.log('Public tables:', tables.map((t) => t.tablename).join(', '));

  for (const t of ['User', 'Category', 'Product', 'ProductVariant', 'ShopSettings', 'Order', 'OrderItem']) {
    try {
      const cols = await prisma.$queryRawUnsafe(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${t}' ORDER BY ordinal_position`
      );
      const cnt = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM "${t}"`);
      console.log(`\n[${t}] ${cnt[0]?.c} rows`);
      console.log('  Columns:', cols.map((c) => `${c.column_name}:${c.data_type}`).join(', '));
    } catch (e) {
      console.log(`[${t}] error:`, e.message);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

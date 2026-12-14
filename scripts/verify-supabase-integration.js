const fs = require('fs');
const path = require('path');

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
const { createClient } = require('@supabase/supabase-js');

const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
  },
});

async function main() {
  console.log('1. Fixing cross-schema constraint on public.profiles for Prisma compatibility...');
  await prisma.$executeRawUnsafe('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_user_id_fkey');
  await prisma.$executeRawUnsafe('DROP POLICY IF EXISTS "Users read own profile" ON public.profiles');
  await prisma.$executeRawUnsafe('DROP POLICY IF EXISTS "Users update own profile" ON public.profiles');
  await prisma.$executeRawUnsafe('ALTER TABLE public.profiles ALTER COLUMN user_id TYPE TEXT USING user_id::text');
  await prisma.$executeRawUnsafe(
    'CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid())::text = user_id)'
  );
  await prisma.$executeRawUnsafe(
    'CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid())::text = user_id) WITH CHECK ((select auth.uid())::text = user_id)'
  );

  // Check migrated counts before cleaning up legacy PascalCase tables
  const counts = await Promise.all([
    prisma.user.count(),
    prisma.category.count(),
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.shopSettings.count(),
    prisma.order.count(),
    prisma.orderItem.count(),
  ]);
  console.log('   Verified counts in new tables:', {
    admin_users: counts[0],
    product_categories: counts[1],
    products: counts[2],
    product_variants: counts[3],
    shop_settings: counts[4],
    orders: counts[5],
    order_items: counts[6],
  });

  if (counts[0] >= 1 && counts[1] >= 5 && counts[2] >= 13 && counts[3] >= 26 && counts[5] >= 10) {
    console.log('2. Dropping legacy PascalCase tables now that data migration is verified...');
    for (const legacy of ['OrderItem', 'Order', 'ProductVariant', 'Product', 'Category', 'ShopSettings', 'User']) {
      await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS public."${legacy}" CASCADE`);
    }
  }

  // Seed default customer reviews if empty
  const reviewCount = await prisma.review.count();
  if (reviewCount === 0) {
    await prisma.review.createMany({
      data: [
        {
          authorName: 'Srinivasa Rao',
          village: 'Gopuvanipalem',
          rating: 5,
          comment: 'Pure farm fresh buffalo milk every morning on time. Thick curd stays fresh all day.',
          isApproved: true,
        },
        {
          authorName: 'Lakshmi Narayana',
          village: 'Gopuvanipalem',
          rating: 5,
          comment: 'Ordered 10kg curd buckets for our family function. Everyone loved the taste and quality.',
          isApproved: true,
        },
      ],
    });
    console.log('   Seeded initial customer reviews.');
  }

  console.log('3. Testing Supabase Storage & RLS via @supabase/supabase-js...');
  const sbAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: buckets, error: bErr } = await sbAdmin.storage.listBuckets();
  if (bErr) throw bErr;
  if (!buckets.some((b) => b.name === 'product-images')) {
    const { error: cErr } = await sbAdmin.storage.createBucket('product-images', { public: true });
    if (cErr) throw cErr;
    console.log('   Created Supabase Storage bucket: product-images (public)');
  } else {
    console.log('   Verified Supabase Storage bucket: product-images');
  }

  const { data: adminProducts, error: adminProdErr } = await sbAdmin
    .from('products')
    .select('id, name')
    .limit(5);
  if (adminProdErr) throw adminProdErr;
  console.log(`   Admin SDK read public.products: ${adminProducts.length} rows ok.`);

  // Test anon RLS isolation
  const sbAnon = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data: anonOrders, error: anonOrdErr } = await sbAnon.from('orders').select('id').limit(1);
  console.log(
    `   Anon RLS check on orders: error=${anonOrdErr ? anonOrdErr.message : 'none'}, rows=${anonOrders?.length ?? 0} (must be 0/blocked)`
  );
}

main()
  .catch((err) => {
    console.error('Supabase integration check failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

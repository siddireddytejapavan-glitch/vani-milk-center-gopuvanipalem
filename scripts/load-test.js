/**
 * Realistic load, concurrency, and overselling protection test runner
 * Run against a local production Next.js server (`npx next start -p 3000 -H 127.0.0.1`):
 *   node scripts/load-test.js
 */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const BASE_URL = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[idx]);
}

async function runConcurrentStage(label, concurrency, totalRequests, requestFn) {
  const latencies = [];
  let okCount = 0;
  let errorCount = 0;
  let rateLimitedCount = 0;
  const startAll = performance.now();

  let cursor = 0;
  async function worker() {
    while (true) {
      const i = cursor++;
      if (i >= totalRequests) break;
      const t0 = performance.now();
      try {
        const res = await requestFn(i);
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.status === 429) {
          rateLimitedCount += 1;
        } else if (res.ok) {
          okCount += 1;
        } else {
          errorCount += 1;
        }
      } catch {
        latencies.push(performance.now() - t0);
        errorCount += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedSec = (performance.now() - startAll) / 1000;
  latencies.sort((a, b) => a - b);
  const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length));
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const rps = (totalRequests / Math.max(0.01, elapsedSec)).toFixed(1);

  console.log(
    `[LOAD:${label}] concurrency=${concurrency} total=${totalRequests} | ok=${okCount} 429=${rateLimitedCount} err=${errorCount} | avg=${avg}ms p95=${p95}ms p99=${p99}ms | ${rps} req/s`
  );
  return { concurrency, totalRequests, okCount, rateLimitedCount, errorCount, avg, p95, p99, rps };
}

async function runOversellRaceTest() {
  // Create temporary isolated product + variant with stockQuantity = 3
  const cat = await prisma.category.findFirst({ select: { id: true } });
  if (!cat) {
    console.log('[RACE] Skipped oversell test (no product categories in DB)');
    return;
  }

  const suffix = Date.now().toString().slice(-6);
  const prod = await prisma.product.create({
    data: {
      categoryId: cat.id,
      name: `Concurrency Race Milk ${suffix}`,
      description: 'Temp test product',
      isActive: true,
    },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: prod.id,
      packSize: '1L',
      price: 70,
      stockQuantity: 3,
      isAvailable: true,
    },
  });

  // Fire 10 simultaneous POST /api/orders for qty=1 each (max 3 should succeed, 7 must 409)
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, idx) =>
      fetch(`${BASE_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: `race_${suffix}_${idx}`,
          customerName: `Race Tester ${idx}`,
          customerPhone: '9876543210',
          address: 'Gopuvanipalem',
          paymentMethod: 'COD',
          items: [{ variantId: variant.id, quantity: 1 }],
        }),
      }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }))
    )
  );

  const created = results.filter((r) => r.status === 201);
  const conflicts = results.filter((r) => r.status === 409);
  const freshVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });

  console.log(
    `[RACE] 10 concurrent checkouts on stock=3 -> 201_created=${created.length}, 409_conflict=${conflicts.length}, final_stock=${freshVariant?.stockQuantity}`
  );

  if (created.length !== 3 || conflicts.length !== 7 || freshVariant?.stockQuantity !== 0) {
    throw new Error(
      `Oversell protection failed! created=${created.length}, conflicts=${conflicts.length}, stock=${freshVariant?.stockQuantity}`
    );
  }

  // Clean up temp variant, product & test orders cleanly
  const codes = created.map((c) => c.body.orderCode).filter(Boolean);
  const orders = await prisma.order.findMany({
    where: { orderCode: { in: codes } },
    select: { id: true },
  });
  const orderIds = orders.map((o) => o.id);
  if (orderIds.length) {
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.notification.deleteMany({ where: { orderCode: { in: codes } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
  }
  await prisma.productVariant.delete({ where: { id: variant.id } });
  await prisma.product.delete({ where: { id: prod.id } });
  console.log('[RACE] Oversell protection verified (3 succeeded, 7 blocked, stock=0) & cleaned up.');
}

async function main() {
  const routes = ['/', '/products', '/api/products', '/api/settings', '/api/version'];
  // Warm up Next.js ISR route caches once before measuring concurrency
  await Promise.all(routes.map((r) => fetch(`${BASE_URL}${r}`).catch(() => {})));

  await runConcurrentStage('50-users', 50, 150, (i) =>
    fetch(`${BASE_URL}${routes[i % routes.length]}`)
  );
  await runConcurrentStage('100-users', 100, 300, (i) =>
    fetch(`${BASE_URL}${routes[i % routes.length]}`)
  );
  await runConcurrentStage('500-users-burst', 500, 500, (i) =>
    fetch(`${BASE_URL}${routes[i % routes.length]}`)
  );

  await runOversellRaceTest();
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('Load test failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});

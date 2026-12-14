const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

function assert(cond, label) {
  if (!cond) {
    console.error(`[FAIL] ${label}`);
    process.exitCode = 1;
    throw new Error(label);
  }
  console.log(`[PASS] ${label}`);
}

function testTranslationParity() {
  const src = fs.readFileSync(
    path.join(process.cwd(), 'src', 'lib', 'translations.ts'),
    'utf8'
  );
  const extractKeys = (lang) => {
    const regex = new RegExp(`\\b${lang}:\\s*\\{([\\s\\S]*?)\\n  \\},`);
    const match = src.match(regex);
    if (!match) return [];
    const keys = [];
    for (const line of match[1].split('\n')) {
      const m = line.match(/^\s*'([^']+)':/);
      if (m) keys.push(m[1]);
    }
    return keys;
  };

  const teKeys = extractKeys('te');
  const enKeys = extractKeys('en');
  const hiKeys = extractKeys('hi');

  assert(teKeys.length > 80, `Telugu dictionary loaded (${teKeys.length} keys)`);
  const missingEn = teKeys.filter((k) => !enKeys.includes(k));
  const missingHi = teKeys.filter((k) => !hiKeys.includes(k));
  assert(missingEn.length === 0, `English covers all Telugu keys (missing: ${missingEn.join(', ')})`);
  assert(missingHi.length === 0, `Hindi covers all Telugu keys (missing: ${missingHi.join(', ')})`);
}

function testDeliveryChargeFormula() {
  const compute = (distanceKm, isFirstOrder, cfg = { free: 1, rate: 8, min: 10, max: 10, repeatFree: 0 }) => {
    if (distanceKm > cfg.max) return null;
    if (distanceKm <= cfg.free) return isFirstOrder ? 0 : cfg.repeatFree;
    const raw = (distanceKm - cfg.free) * cfg.rate;
    const rounded = Math.ceil(raw / 5) * 5;
    return Math.max(cfg.min, rounded);
  };

  assert(compute(0.8, true) === 0, 'First order within 1 km is free (₹0)');
  assert(compute(0.8, false) === 0, 'Repeat order within 1 km uses repeatFree setting (₹0)');
  assert(compute(0.8, false, { free: 1, rate: 8, min: 10, max: 10, repeatFree: 5 }) === 5, 'Repeat order within 1 km respects custom ₹5 setting');
  assert(compute(1.5, true) === 10, '1.5 km applies ₹10 minimum beyond free 1 km');
  assert(compute(2.4, true) === 15, '2.4 km: (2.4 - 1) * 8 = 11.2 -> rounded up to next ₹5 = ₹15');
  assert(compute(5.0, false) === 35, '5.0 km: (5 - 1) * 8 = 32 -> rounded up to next ₹5 = ₹35');
  assert(compute(12.0, true) === null, '12.0 km exceeds max 10 km -> null (call shop)');
}

async function testHttpEndpoints() {
  console.log(`\nTesting live Next.js server at ${BASE_URL} ...\n`);

  const publicPages = ['/', '/products', '/cart', '/about', '/contact', '/qr', '/delivery', '/offline', '/manifest.webmanifest', '/delivery/manifest.webmanifest', '/admin/manifest.webmanifest', '/sw.js'];
  for (const page of publicPages) {
    const res = await fetch(`${BASE_URL}${page}`);
    assert(res.status === 200, `GET ${page} returns 200 (got ${res.status})`);
  }

  const homeHtml = await (await fetch(`${BASE_URL}/`)).text();
  assert(homeHtml.includes('lang="te"'), 'Home page defaults to Telugu (lang="te")');
  assert(homeHtml.includes('application/ld+json'), 'Home page includes LocalBusiness JSON-LD');
  assert(!homeHtml.includes('Admin Login'), 'Public home page does not show Admin Login link');

  const robotsTxt = await (await fetch(`${BASE_URL}/robots.txt`)).text();
  assert(robotsTxt.includes('Disallow: /admin'), 'robots.txt disallows /admin');
  assert(robotsTxt.includes('Disallow: /delivery'), 'robots.txt disallows /delivery');
  assert(robotsTxt.includes('Disallow: /track'), 'robots.txt disallows /track');

  const sitemapXml = await (await fetch(`${BASE_URL}/sitemap.xml`)).text();
  assert(!sitemapXml.includes('/admin'), 'sitemap.xml excludes /admin');
  assert(!sitemapXml.includes('/delivery'), 'sitemap.xml excludes /delivery');
  assert(!sitemapXml.includes('/track'), 'sitemap.xml excludes /track');

  const prodRes = await fetch(`${BASE_URL}/api/products`);
  assert(prodRes.status === 200, 'GET /api/products returns 200');
  const prodJson = await prodRes.json();
  assert(Array.isArray(prodJson.products) && prodJson.products.length > 0, 'GET /api/products returns active products');
  const firstVariant = prodJson.products[0].variants[0];
  assert(firstVariant.stockQuantity === undefined, 'Public /api/products strips stockQuantity');
  assert(typeof firstVariant.inStock === 'boolean', 'Public /api/products exposes boolean inStock');

  const settingsRes = await fetch(`${BASE_URL}/api/settings`);
  assert(settingsRes.status === 200, 'GET /api/settings returns 200');

  const unauthAdmin = await fetch(`${BASE_URL}/admin`, { redirect: 'manual' });
  assert(unauthAdmin.status === 307 || unauthAdmin.status === 302, '/admin redirects unauthenticated users');

  const forgedAdmin = await fetch(`${BASE_URL}/admin`, {
    redirect: 'manual',
    headers: { Cookie: 'dairy_admin_token=forged.jwt.token' },
  });
  assert(forgedAdmin.status === 307 || forgedAdmin.status === 302, '/admin rejects forged JWT cookie');

  const dbStatusUnauth = await fetch(`${BASE_URL}/api/database/status`);
  assert(dbStatusUnauth.status === 401, 'GET /api/database/status requires admin auth (401)');

  const protectedAdminGets = [
    '/api/admin/inventory',
    '/api/admin/reports',
    '/api/admin/audit-logs',
    '/api/admin/delivery-rules',
    '/api/admin/delivery-boys',
    '/api/subscriptions',
  ];
  for (const route of protectedAdminGets) {
    const r = await fetch(`${BASE_URL}${route}`);
    assert(r.status === 401, `GET ${route} requires admin auth (401, got ${r.status})`);
  }

  const unauthGen = await fetch(`${BASE_URL}/api/subscriptions/generate`, { method: 'POST' });
  assert(unauthGen.status === 401, `POST /api/subscriptions/generate requires admin/cron auth (401, got ${unauthGen.status})`);

  const unauthStatusPatch = await fetch(`${BASE_URL}/api/delivery/portal/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: 'x', status: 'Delivered' }),
  });
  assert(unauthStatusPatch.status === 401, `PATCH /api/delivery/portal/status requires delivery auth (401, got ${unauthStatusPatch.status})`);

  const badPortal = await fetch(`${BASE_URL}/api/delivery/portal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tokenCode: 'BAD-TOKEN' }),
  });
  assert(badPortal.status === 401 || badPortal.status === 503, `POST /api/delivery/portal rejects invalid token (${badPortal.status})`);

  const estRes = await fetch(`${BASE_URL}/api/delivery/estimate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address: 'Main Road, Gopuvanipalem', phone: '9876543210' }),
  });
  assert(estRes.status === 200, 'POST /api/delivery/estimate returns 200');

  const badOrder = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerName: '', items: [] }),
  });
  assert(badOrder.status === 400, 'POST /api/orders validates and rejects invalid payload (400)');

  const validOrder = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Test Customer',
      customerPhone: '9876543210',
      address: 'Gopuvanipalem',
      items: [{ variantId: firstVariant.id, quantity: 2 }],
    }),
  });
  assert(validOrder.status === 201, 'POST /api/orders creates order and computes server total');
  const orderJson = await validOrder.json();
  assert(
    typeof orderJson.orderCode === 'string' && orderJson.orderCode.startsWith('VMC-'),
    `Order received human-readable VMC code (${orderJson.orderCode})`
  );
  assert(
    orderJson.subtotal === firstVariant.price * 2,
    `Server verified subtotal = ₹${orderJson.subtotal}`
  );
}

async function main() {
  testTranslationParity();
  testDeliveryChargeFormula();
  await testHttpEndpoints();
  console.log('\nAll verification checks passed!');
}

main().catch((err) => {
  console.error('Verification failed:', err.message || err);
  process.exit(1);
});

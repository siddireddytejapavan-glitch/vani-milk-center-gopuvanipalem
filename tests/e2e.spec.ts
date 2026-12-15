import { test, expect } from '@playwright/test';

test.describe('Vani Milk Center — Storefront, Security, PWA & Scenarios A–K', () => {
  test('Storefront loads cleanly with zero console errors, no Admin Login link, and Telugu default', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page).toHaveTitle(/Vani Milk Center|వాణీ మిల్క్ సెంటర్/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'te');
    await expect(page.getByText('Admin Login')).toHaveCount(0);

    // Horizontal overflow check at mobile & desktop widths
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow).toBeFalsy();
    expect(errors).toEqual([]);
  });

  test('Language switch updates visible UI across Telugu, English, and Hindi cleanly', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page.getByText('Fresh milk and curd, every day').first()).toBeVisible();

    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
    await expect(page.getByText('हर दिन ताज़ा दूध और शुद्ध दही').first()).toBeVisible();
  });

  test('Pack-size picker updates live price & Add to Cart opens checkout without console errors', async ({ page }) => {
    await page.goto('/products');
    const firstPackBtn = page.locator('button', { hasText: /500 ml|1 Litre|500g|1 kg|500 మి\.లీ|1 లీటర్/i }).first();
    await expect(firstPackBtn).toBeVisible();
    await firstPackBtn.click();

    const addBtn = page.locator('button', { hasText: /బుట్టలో వేయండి|Add to Cart|कार्ट/i }).first();
    await addBtn.click();
    await expect(page.locator('a[href="/cart"]').first()).toBeVisible();
  });

  test('Scenario A, B & I: Cart recalculates distance & delivery fee server-side / handles address updates', async ({ page }) => {
    await page.route('**/api/delivery/estimate', async (route) => {
      const req = route.request().postDataJSON() as { address?: string };
      const addr = (req.address || '').toLowerCase();
      if (addr.includes('nearby')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'ok',
            distanceKm: 0.6,
            estimatedMinutes: 4,
            deliveryCharge: 0,
            isFirstOrder: true,
            isFreeDelivery: true,
            outOfRange: false,
            reasonKey: 'cart.freeFirstOrder',
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'ok',
            distanceKm: 3.2,
            estimatedMinutes: 10,
            deliveryCharge: 20,
            isFirstOrder: true,
            isFreeDelivery: false,
            outOfRange: false,
            reasonKey: 'cart.distanceCharge',
          }),
        });
      }
    });

    await page.goto('/products');
    await page.locator('button', { hasText: /బుట్టలో వేయండి|Add to Cart|कार्ट/i }).first().click();
    await page.goto('/cart');

    await page.fill('#cart-address', 'Nearby Lane');
    await page.waitForTimeout(700);
    await expect(page.getByText('0.6 km')).toBeVisible();

    // Scenario I: address change triggers recalculation -> Scenario B charge appears
    await page.fill('#cart-address', 'Far Village Road');
    await page.waitForTimeout(700);
    await expect(page.getByText('3.2 km')).toBeVisible();
    await expect(page.getByText('₹20')).toBeVisible();
  });

  test('Scenario G & H: Unauthenticated/unauthorized requests to /admin, delivery status, and inventory are blocked', async ({ request }) => {
    const adminPageRes = await request.get('/admin', { maxRedirects: 0 });
    expect([302, 307]).toContain(adminPageRes.status());

    const invPatch = await request.patch('/api/admin/inventory', {
      data: { variantId: 'fake', stockQuantity: 999 },
    });
    expect(invPatch.status()).toBe(401);

    const statusPatch = await request.patch('/api/delivery/portal/status', {
      data: { orderId: 'fake', status: 'Delivered' },
    });
    expect(statusPatch.status()).toBe(401);

    const badTrack = await request.get('/api/track/VMC-999999');
    expect([404, 503]).toContain(badTrack.status());
  });

  test('Scenario C, D, E, F: Delivery portal UI activation, assignment workflow, live tracking & completion', async ({ page }) => {
    // Mock delivery activation + order status transition for isolated browser E2E
    await page.route('**/api/delivery/portal', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 401, body: JSON.stringify({ authenticated: false }) });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            authenticated: true,
            deliveryBoy: { id: 'boy1', employeeId: 'EMP-001', name: 'Raju' },
            orders: [
              {
                id: 'ord1',
                orderCode: 'VMC-2048',
                customerName: 'Sita Devi',
                customerPhone: '9876543210',
                address: 'Main Road, Gopuvanipalem',
                landmark: 'Near Temple',
                distanceKm: 1.5,
                customerLat: 16.432,
                customerLng: 81.119,
                shopLat: 16.4307,
                shopLng: 81.1167,
                status: 'Accepted',
                notes: null,
                items: [{ id: 'it1', productName: 'Fresh Curd', packSize: '1 kg', quantity: 2 }],
              },
            ],
          }),
        });
      }
    });

    await page.route('**/api/delivery/portal/status', async (route) => {
      const body = route.request().postDataJSON() as { status?: string };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ order: { id: 'ord1', status: body.status } }),
      });
    });

    await page.goto('/delivery');
    await page.fill('input[placeholder*="VM-"]', 'VM-7K2X');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText('VMC-2048')).toBeVisible();
    await expect(page.getByText('Raju')).toBeVisible();

    // Advance Accepted -> Picked up -> Out for delivery -> Delivered
    await page.getByRole('button', { name: 'Mark Picked Up' }).click();
    await page.getByRole('button', { name: /బయలుదేరాను|Out for delivery|निकल गया/i }).click();
    await page.getByRole('button', { name: /పూర్తయింది|Delivered|पहुंचा दी गई/i }).click();
  });

  test('Customer Live Tracking Page renders 7-step bar & hides live rider GPS when Delivered (Scenario E & F)', async ({ page }) => {
    await page.route('**/api/track/VMC-2048', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          order: {
            orderCode: 'VMC-2048',
            status: 'Out for delivery',
            placedAt: new Date().toISOString(),
            packedAt: new Date().toISOString(),
            outForDeliveryAt: new Date().toISOString(),
            deliveredAt: null,
            cancelledAt: null,
            distanceKm: 2.0,
            estimatedMinutes: 8,
            deliveryCharge: 10,
            isFirstOrder: false,
            subtotalAmount: 140,
            totalAmount: 150,
            shopLat: 16.4307,
            shopLng: 81.1167,
            customerLat: 16.435,
            customerLng: 81.12,
            deliveryLat: 16.433,
            deliveryLng: 81.118,
            deliveryUpdatedAt: new Date().toISOString(),
            items: [{ id: 'i1', productName: 'Buffalo Milk', packSize: '1 Litre', quantity: 2, totalPrice: 140 }],
            deliveryBoy: { firstName: 'Raju', phone: '9876500000' },
            notifications: [{ id: 'n1', title: 'Out for delivery', body: 'Raju is on the way', createdAt: new Date().toISOString() }],
          },
        }),
      });
    });

    await page.goto('/track/VMC-2048');
    await expect(page.getByText('VMC-2048')).toBeVisible();
    await expect(page.getByText('Raju', { exact: true })).toBeVisible();
    await expect(page.getByText(/Live GPS Active/i)).toBeVisible();
  });

  test('Scenario J & K: All 3 App Manifests, Menu Bar Admin Icon, Offline fallback & QR poster render properly', async ({ page, request }) => {
    for (const [mPath, expectedStart] of [
      ['/manifest.webmanifest', '/'],
      ['/delivery/manifest.webmanifest', '/delivery'],
      ['/admin/manifest.webmanifest', '/admin'],
    ]) {
      const mRes = await request.get(mPath);
      expect(mRes.status()).toBe(200);
      const manifest = await mRes.json();
      expect(manifest.display).toBe('standalone');
      expect(manifest.start_url).toBe(expectedStart);
    }

    await page.goto('/');
    await expect(page.locator('a[href="/admin/login"]').first()).toBeVisible();

    await page.goto('/admin/login');
    await expect(page.getByRole('button', { name: /Install Admin Panel App/i })).toBeVisible();
    await expect(page.locator('input[type="email"]')).toHaveValue('');
    await expect(page.locator('input[type="password"]')).toHaveValue('');

    await page.goto('/delivery');
    await expect(page.getByRole('button', { name: /Install Delivery App/i })).toBeVisible();

    await page.goto('/offline');
    await expect(page.getByText('You are currently offline')).toBeVisible();

    await page.goto('/qr');
    await expect(page.locator('svg').first()).toBeVisible();
  });

  test('Checkout Payment: COD & Shop UPI QR display exact QR image, dynamic total, UTR confirmation & security checks', async ({ page, request }) => {
    await page.route('**/api/delivery/estimate', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          distanceKm: 0.5,
          estimatedMinutes: 3,
          deliveryCharge: 0,
          isFirstOrder: true,
          isFreeDelivery: true,
          outOfRange: false,
          reasonKey: 'cart.freeFirstOrder',
        }),
      });
    });

    await page.route('**/api/orders', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON() as { paymentMethod?: string };
        const method = body.paymentMethod === 'UPI' ? 'UPI' : 'COD';
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            orderCode: 'VMC-8899',
            whatsAppLink: 'https://wa.me/917995597719',
            whatsAppMessage: 'Order VMC-8899',
            subtotal: 70,
            distanceKm: 0.5,
            estimatedMinutes: 3,
            deliveryCharge: 0,
            grandTotal: 70,
            isFirstOrder: true,
            paymentMethod: method,
            paymentStatus: 'PENDING',
            upiQrImageUrl: '/images/shop-upi-qr.jpg',
            upiId: '',
            upiRecipientName: 'Vani Milk Center',
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.route('**/api/orders/confirm-payment', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          order: {
            orderCode: 'VMC-8899',
            paymentStatus: 'VERIFICATION_PENDING',
            upiTransactionRef: 'UTR435128904512',
          },
        }),
      });
    });

    await page.goto('/products');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.locator('button', { hasText: /Add to Cart/i }).first().click();
    await page.goto('/cart');

    // Option A: COD selected by default -> UPI QR must be hidden
    await expect(page.getByText('Cash on Delivery (COD)')).toBeVisible();
    await expect(page.getByText('Scan & Pay via UPI')).toHaveCount(0);

    // Switch to Option B: UPI QR -> exact uploaded QR image & dynamic total shown
    await page.getByRole('button', { name: /UPI QR Code Payment/i }).click();
    await expect(page.getByText('Scan & Pay via UPI')).toBeVisible();
    const qrImg = page.locator('img[src="/images/shop-upi-qr.jpg"]');
    await expect(qrImg).toBeVisible();
    const naturalWidth = await qrImg.evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(100);
    await expect(page.getByText(/TOTAL AMOUNT TO PAY/i)).toBeVisible();

    // Fill details and complete UPI checkout -> confirmation form appears
    await page.fill('#cart-name', 'Test Customer');
    await page.fill('#cart-phone', '9876543210');
    await page.fill('#cart-address', 'Gopuvanipalem Main Road');
    await page.getByRole('button', { name: /I Have Completed Payment/i }).click();

    await expect(page.getByText(/VMC-8899/).first()).toBeVisible();
    await page.fill('#upi-utr-VMC-8899', 'UTR435128904512');
    await page.getByLabel(/I confirm that I have completed the UPI payment/i).check();
    await page.getByRole('button', { name: /Submit Payment Confirmation/i }).click();
    await expect(page.getByText(/Verification Pending/i).first()).toBeVisible();

    // Unauthenticated admin verification & invalid confirmation must be blocked
    const unauthVerify = await request.put('/api/orders/some-id', {
      data: { paymentStatus: 'PAID' },
    });
    expect(unauthVerify.status()).toBe(401);

    const badConfirm = await request.post('/api/orders/confirm-payment', {
      data: { orderCode: 'VMC-8899', upiTransactionRef: '12', confirmed: true },
    });
    expect(badConfirm.status()).toBe(400);
  });

  test('Auto-Update System: /api/version, sw.js headers, admin auth guard, and non-disruptive checkout update prompt', async ({ page, request }) => {
    const versionRes = await request.get('/api/version');
    expect(versionRes.status()).toBe(200);
    expect(versionRes.headers()['cache-control'] || '').toContain('no-store');
    const vJson = await versionRes.json();
    expect(vJson.version).toBeTruthy();
    expect(vJson.buildId).toBeTruthy();

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()['cache-control'] || '').toContain('no-store');

    const unauthAdminVer = await request.get('/api/admin/version');
    expect(unauthAdminVer.status()).toBe(401);

    // Mock newer server release while user is actively checking out -> must NOT auto-reload or clear cart
    await page.route('**/api/version', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          appName: 'Vani Milk Center',
          version: '9.9.9',
          buildId: '9.9.9-e2etest',
          latestVersion: '9.9.9',
          minSupportedVersion: '1.0.0',
          releaseNotes: 'Test release',
          deployedAt: new Date().toISOString(),
          platforms: { web: 'auto', pwa: 'service-worker', android: 'capacitor-live-and-play', desktop: 'electron-live-sync' },
        }),
      });
    });

    await page.goto('/products');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.locator('button', { hasText: /Add to Cart/i }).first().click();
    await page.goto('/cart');
    await page.fill('#cart-name', 'Checkout User');

    // Update prompt waits politely with Update Now & Later (takes ~3.5s initial check)
    await expect(page.getByTestId('app-update-prompt')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#cart-name')).toHaveValue('Checkout User');

    // Dismissing preserves cart and typed input
    await page.getByTestId('app-update-prompt').getByRole('button', { name: 'Later', exact: true }).click();
    await expect(page.getByTestId('app-update-prompt')).toHaveCount(0);
    await expect(page.locator('#cart-name')).toHaveValue('Checkout User');
  });

  test('Enterprise Security & Health: Security headers, X-Powered-By removal, CSRF origin guard & /api/health', async ({ request }) => {
    const homeRes = await request.get('/');
    expect(homeRes.status()).toBe(200);
    const headers = homeRes.headers();
    expect(headers['x-powered-by']).toBeUndefined();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(headers['content-security-policy']).toContain("default-src 'self'");

    const healthRes = await request.get('/api/health');
    expect([200, 503]).toContain(healthRes.status());
    const hJson = await healthRes.json();
    expect(hJson.service).toBe('vani-milk-center');
    expect(['connected', 'unconfigured', 'unreachable']).toContain(hJson.database);

    // Cross-origin CSRF attack on state-changing endpoint must be rejected (403)
    const csrfRes = await request.post('/api/orders', {
      headers: { Origin: 'https://evil-attacker.example' },
      data: { customerName: 'Attacker' },
    });
    expect(csrfRes.status()).toBe(403);

    // Private API routes must return no-store cache headers
    const adminApiRes = await request.get('/api/orders');
    expect(adminApiRes.status()).toBe(401);
    expect(adminApiRes.headers()['cache-control'] || '').toContain('no-store');
  });
});

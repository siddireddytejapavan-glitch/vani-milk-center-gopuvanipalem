# Vani Milk Center, Gopuvanipalem — Smart Dairy E-Commerce & Delivery Platform

Production Next.js 15 (App Router) + React 19 + Tailwind CSS + Prisma + Supabase PostgreSQL platform for **Vani Milk Center, Gopuvanipalem, AP 521002** (`https://vani-milk-center-gopuvanipalem.vercel.app/`).

## Key Applications & Routes

1. **Customer Web & Installable PWA** (`/`, `/products`, `/cart`, `/track/[id]`, `/qr`, `/offline`)
   - Multi-language UI: Telugu default (`te`), English (`en`), Hindi (`hi`) with 100% dictionary-driven copy.
   - Live IST Open/Closed badge, Today's Milk/Curd price strip, pack-size picker with live price updates, Function curd buckets, and Monthly Milk Subscriptions (`/api/subscriptions`).
   - Checkout supports **Cash on Delivery (COD)** and **Shop UPI QR Payment** (`public/images/shop-upi-qr.jpg`) with UTR & screenshot verification (`VERIFICATION_PENDING` until owner-verified), idempotency duplicate protection, atomic stock decrements, and server-side Google Maps route distance/delivery fee calculation.
   - 7-step live order tracking (`/track/[id]`) with active rider GPS map, ETA, payment verification status, and Call/WhatsApp shop buttons.
   - Automatic, checkout-safe desktop & PWA version synchronization (`AppUpdater`, `/api/version`, `public/sw.js`).

2. **Delivery Partner Mobile Portal** (`/delivery`)
   - Quick Token (`VM-XXXX`), Employee ID + Password login (`/api/delivery/auth/login`), and single-use expiring SHA-256 invitation token activation (`/api/delivery/auth/activate`).
   - Delivery workflow (`Accepted -> Picked up -> Out for delivery -> Delivered`) plus `Rejected` / `Failed` with reason and throttled GPS tracking.

3. **Owner-Only Admin Dashboard** (`/admin`)
   - Overview KPIs, Orders & Payment Verification (`COD` & `UPI` UTR/screenshot review), Products & Variants, Inventory Stock Alerts, Categories, Subscriptions, Delivery Boys & Tokens, App Updates (`/admin/updates`), Reports & CSV Export/Print, Audit Logs, and Shop Settings (`/admin/settings`).
   - Secured behind Edge JWT middleware, `HttpOnly`/`Secure` cookies, CSRF origin validation, rate-limited logins, and strict `no-store` private API headers.

4. **Android & Desktop Wrappers**
   - **Android (Capacitor):** `capacitor.customer.config.ts`, `capacitor.delivery.config.ts`, `capacitor.admin.config.ts`.
   - **Windows Desktop (Electron):** Shop counter & receipt printing app in `desktop/`.

## Local Development & Verification

```bash
npm install
npx prisma generate
npm run dev
```

Verification scripts:

```bash
npx tsc --noEmit
npm run lint
npm run build
node scripts/test-http-endpoints.js
node scripts/load-test.js
npx playwright test
```

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for Vercel environment variables, database setup, and production deployment steps.

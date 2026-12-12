# PROJECT AUDIT — Vani Milk Center, Gopuvanipalem

**Audit Date:** 2026-12-12  
**Repository:** `vani-milk-center-gopuvanipalem`  
**Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Prisma ORM, Supabase PostgreSQL, Vercel  

---

## 1. Existing Features (Verified in Codebase)

- **Customer Storefront (`/`, `/products`, `/about`, `/contact`, `/cart`, `/qr`)**
  - Telugu (`te`, default), English (`en`), and Hindi (`hi`) language switching via `src/lib/translations.ts` and `src/context/LanguageContext.tsx`.
  - Today's milk/curd rate strip and live IST (`Asia/Kolkata`) open/closed badge (`src/lib/hours.ts`, `TodayPriceStrip.tsx`).
  - Product cards with per-pack-size pricing, live price updates, `Available` / `Sold out` status (no public stock count leak), and `Ask on WhatsApp` fallback when price is `0`.
  - Cart drawer & `/cart` checkout with WhatsApp formatted order generation (`src/lib/whatsapp.ts`) and server-side price calculation (`POST /api/orders`).
  - Function curd bucket order form (`FunctionOrderForm.tsx`) and monthly milk subscription enquiry form (`SubscriptionSection.tsx`) going to WhatsApp.
  - Plain address + landmark + embedded Google Map + Get Directions + mobile sticky bottom bar (`Call`, `WhatsApp`, `Directions`).
  - Printable counter QR code poster (`/qr`).
- **Admin Dashboard (`/admin`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/delivery-boys`, `/admin/settings`)**
  - Cryptographic HS256 Edge JWT verification in `src/middleware.ts` (`src/lib/jwtEdge.ts`) and `httpOnly` cookie session (`src/lib/auth.ts`).
  - Product, variant, category, order, delivery boy token, and shop settings management.
- **Customer Tracking & Delivery Portal (`/track/[id]`, `/delivery`)**
  - Scoped customer order tracking (`VMC-XXXX`) with step timestamps and rate-limited lookup (`/api/track/[id]`).
  - Token-based delivery portal (`/delivery`) scoped to the assigned delivery boy without exposing payment amounts.

---

## 2. Existing Errors & Environment Gaps Found

1. **Supabase Database Connectivity (`ENOTFOUND`):**
   - `node scripts/test-db-connection.js` fails in the current environment with `FATAL: (ENOTFOUND) tenant/user postgres.uvzmjqdhzldjevuqnbwn not found`. All public pages degrade gracefully to fallback defaults in `src/lib/catalog.ts`, while database-backed mutations require an active Supabase project connection string.
2. **Missing External Credentials:**
   - `GOOGLE_MAPS_API_KEY` is not configured in `.env.local`, so live driving-route distance lookups fall back to `unavailable` ("Delivery charge will be confirmed on WhatsApp").
   - Firebase Cloud Messaging (`FIREBASE_*`) credentials are not configured yet.
3. **Missing Native Build Toolchains on Local PC:**
   - Java JDK, Android Studio, and Android SDK are not installed (`where.exe java adb` empty; `%LOCALAPPDATA%\Android\Sdk` missing). APK compilation cannot run locally until Android Studio/JDK is installed.

---

## 3. Missing Features (Against Master Platform Specification)

1. **Database Schema & Governance:**
   - Need full 22-table Supabase schema (`profiles`, `customers`, `admin_users`, `delivery_boys`, `delivery_boy_tokens`, `products`, `product_categories`, `product_variants`, `inventory`, `orders`, `order_items`, `customer_addresses`, `delivery_assignments`, `delivery_locations`, `delivery_fee_rules`, `milk_subscriptions`, `subscription_deliveries`, `payments`, `notifications`, `shop_settings`, `audit_logs`, `reviews`) plus full RLS policies and `audit_logs` recording.
2. **Delivery Boy Token Activation & Live GPS Workflow:**
   - Need Employee ID + hashed single-use expiring invitation tokens (`delivery_boy_tokens`) for account activation + password login, full status workflow (`PENDING → ACCEPTED → PICKED_UP → OUT_FOR_DELIVERY → DELIVERED` plus `REJECTED` / `FAILED_DELIVERY` with reason), offline GPS queue, and consent toggle.
3. **Automated Monthly Milk Subscriptions:**
   - Need real DB persistence (`milk_subscriptions` & `subscription_deliveries`), pause/resume/cancel, and duplicate-safe daily delivery generation job.
4. **Google Maps Routes API v2 + Route Caching:**
   - Upgrade from Distance Matrix only to Google Maps **Routes API** (`computeRoutes`) with server-side caching and support for both per-km and slab rules in `delivery_fee_rules`.
5. **Realtime Notifications, Checkout Enhancements & Buy Now:**
   - In-app `notifications` feed + Firebase push hook, "Buy Now" shortcut, payment method choice (COD / UPI), and server-side payment verification hook.
6. **3D Dairy Hero & Smooth Animations:**
   - Add `framer-motion` animations and a mobile-optimized 3D milk splash hero canvas respecting `prefers-reduced-motion`.
7. **Admin Reports, Inventory & Audit Logs:**
   - Daily/weekly/monthly sales, product-wise sales, delivery boy performance, CSV export, printable reports, low-stock inventory view, and audit log viewer.
8. **PWA, Separate Capacitor Android Configs & Electron Desktop App:**
   - Add Web App Manifest, Service Worker, offline fallback, real Install App prompt, separate Customer & Delivery Capacitor Android configs, and Electron Windows desktop wrapper.
9. **Playwright E2E Test Suite:**
   - Add automated Playwright tests covering Scenarios A–K.

---

## 4. Security & Performance Findings

- **Security:**
  - `src/app/api/orders/route.ts` already enforces server-side pricing and distance fees; must add `audit_logs`, hashed single-use `delivery_boy_tokens`, and strict per-role checks on all new endpoints (subscriptions, notifications, inventory, reports, GPS streaming).
  - Never expose `SUPABASE_SECRET_KEY` or `GOOGLE_MAPS_API_KEY` in client bundles or Electron desktop code.
- **Performance:**
  - Any 3D/animation enhancements must stay lightweight (`prefers-reduced-motion`, throttled canvas, lazy loading below the fold) so cheap Android devices remain responsive.

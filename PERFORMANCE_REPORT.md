# Performance, Speed, Responsiveness & SEO Optimization Report

**Project:** Vani Milk Center, Gopuvanipalem  
**Audit & Optimization Date:** 2026-12-14

---

## 1. Root Causes Identified in Phase 1 Audit

1. **Inline Base64 Product Images Stored Inside PostgreSQL (`404 KB` DB Bloat):**
   - 3 products (`Vijaya chitti puri`: 168 KB, `vijaya paneer`: 161 KB, `vijaya Butter`: 75 KB) stored raw `data:image/jpeg;base64,...` strings inside `products.image_url`.
   - These base64 strings were serialized twice into `/` HTML + RSC payloads (`1.03 MB` HTML) and `/api/products` JSON (`420 KB`), and bypassed `next/image` optimization.
2. **Oversized Static Product JPEGs (`7,287 KB` Total in `public/images/`):**
   - Product images ranged from `644 KB` to `828.7 KB` each (`buttermilk.jpg`: 828.7 KB, `lassi.jpg`: 769.7 KB, `curd-bucket.jpg`: 683.7 KB, `fresh-curd.jpg`: 654.6 KB, `fresh-milk.jpg`: 644.1 KB).
3. **`force-dynamic` & Uncached Repeated Queries Across `RootLayout` + Pages:**
   - `RootLayout` queried `getShopSettings()` + `getAllProductsAndCategories()` uncached on every route, while `/`, `/products`, `/about`, and `/contact` used `export const dynamic = 'force-dynamic'`, causing `1.4s – 8.2s` TTFB over cross-region `us-west-1` PostgreSQL connections.
4. **Heavy Client Animation Bundle & Eager Third-Party Map Embed:**
   - `framer-motion` was bundled synchronously in `Hero.tsx`, `HeroSplash3D.tsx`, and `ProductCard.tsx`.
   - Google Maps `<iframe>` in `ContactSection.tsx` was rendered in initial SSR markup on `/`.
5. **Unthrottled Search Filtering, Hidden-Tab Polling & Font Weight Count:**
   - `HomeProductsSection` and `ProductsClientView` filtered on every keystroke without `useDeferredValue`.
   - `AdminShell` and `track/[id]` polled even when browser tabs were hidden (`document.hidden`).
   - `Poppins` and `Noto_Sans_Telugu` both loaded 5 weights (`400, 500, 600, 700, 800`).

---

## 2. Optimizations Implemented

- **Database & Storage Offloading (`scripts/optimize-db-images.js`, `src/app/api/upload/route.ts`):**
  - Migrated all 3 inline base64 DB images to the Supabase Storage `product-images` public bucket (CDN URLs).
  - Updated `POST /api/upload` to automatically resize (`max 1200px` wide) and convert raster uploads to compressed WebP (`quality: 82`, 1-year cache control) using `sharp`.
- **Image Compression:**
  - Compressed oversized local JPEGs in `public/images/` with `sharp` (`mozjpeg` progressive, max width `1200px`), shrinking total image assets from `7,287.2 KB` down to `1,853.7 KB` (`~75%` reduction).
- **Database Composite Indexes (`scripts/add-perf-indexes.js`, `prisma/schema.prisma`):**
  - Non-destructively added `products_active_featured_created_idx`, `product_variants_product_price_idx`, `orders_phone_created_idx`, and `notifications_role_read_created_idx`.
- **Server Caching & ISR (`src/lib/catalog.ts`, public pages & admin mutations):**
  - Added `unstable_cache` (`revalidate: 60`, tags `'catalog'` & `'settings'`) with selective `select` queries.
  - Added `revalidateTag('catalog')` / `revalidateTag('settings')` on all admin mutations (`/api/products`, `/api/products/[id]`, `/api/categories`, `/api/categories/[id]`, `/api/settings`, `/api/admin/inventory`, `/api/database/status`).
  - Converted `/`, `/products`, `/about`, and `/contact` from `force-dynamic` to ISR (`revalidate = 60` / `300`) and shared cached reads inside `/api/products` and `/api/settings` with `s-maxage=60, stale-while-revalidate=300`.
- **Frontend Bundle, GPU Animations & Code Splitting:**
  - Removed `framer-motion` from `Hero.tsx`, `HeroSplash3D.tsx`, `ProductCard.tsx` and uninstalled `framer-motion` from `package.json`.
  - Replaced with GPU-composited CSS transitions & `@keyframes` (`transform`, `opacity`, `prefers-reduced-motion`, `content-visibility: auto`).
  - Wrapped `ProductCard` with `React.memo`; added `useDeferredValue` to product search; dynamically imported below-the-fold sections in `src/app/(customer)/page.tsx`; lazy-mounted Google Maps `<iframe>` via `IntersectionObserver`.
  - Added `loading.tsx` skeletons on `/`, `/products`, and `/admin`; trimmed unused font weight `500` in `src/app/layout.tsx`; added `visibilitychange` checks to admin and tracking polling.
- **Technical SEO & Mobile Meta:**
  - Added `alternates.canonical` on `/`, `/products`, `/about`, `/contact`, and `/qr`.
  - Added `noindex, follow` on `/cart` (`src/app/(customer)/cart/layout.tsx`) and updated `src/app/robots.ts` to disallow `/cart` and `/offline` alongside `/admin`, `/api`, `/delivery`, `/track`, `/orders`.
  - Enriched `LocalBusiness` JSON-LD on `/` with `GeoCoordinates`, `areaServed`, and dynamic shop hours; added `viewport` + `dns-prefetch` for Supabase Storage.

---

## 3. Before vs. After Performance Measurements

> **Note:** "Before" measurements were captured directly against the live pre-optimization Vercel deployment; "After" measurements were captured against the local optimized production server (`npx next start -p 3000`) connected to live Supabase PostgreSQL.

| Metric / Endpoint | Before (Live Vercel) | After (Local `next start`, Warm Cache) | Reduction |
|---|---|---|---|
| `/` HTML Payload | `1,037,682 B` (~1.01 MB) | `240,775 B` | **-76.8%** |
| `/products` HTML Payload | `988,847 B` (~966 KB) | `39,207 B` | **-96.0%** |
| `/api/products` JSON Payload | `419,819 B` (~410 KB) | `15,385 B` | **-96.3%** |
| `public/images/` Asset Size | `7,287.2 KB` | `1,853.7 KB` | **-74.6%** |
| `/` Latency | `8,250 ms` (`no-cache`) | `51 ms` cold / `18 ms` repeat (`s-maxage=60`) | **ISR Cached** |
| `/products` Latency | `3,430 ms` (`no-cache`) | `13 ms` cold / `16 ms` repeat (`s-maxage=60`) | **ISR Cached** |
| `/api/products` Latency | `6,863 ms` | `18 ms` cold / `8 ms` repeat | **ISR/CDN Cached** |
| `/api/settings` Latency | `1,434 ms` | `8 ms` cold / `19 ms` repeat | **ISR/CDN Cached** |

### Mobile (`360x800`) Core Web Vitals on `/` (`chromium-desktop` Playwright headless check)
- **First Visit (Cold Image Cache):** `TTFB: 33 ms` · `DOMContentLoaded: 307 ms` · `Load: 474 ms` · `FCP: 1,088 ms` · `LCP: 1,088 ms` · `CLS: 0.0047` · `hasMapsIframeOnInitialLoad: 0`
- **Repeat Visit (Warm Cache):** `TTFB: 28 ms` · `DOMContentLoaded: 110 ms` · `Load: 178 ms` · `FCP: 360 ms` · `LCP: 360 ms` · `CLS: 0.0047` · `resourceTransferKB: 4 KB`

---

## 4. Verification Results (Run After Final Edits)
- `npx tsc --noEmit`: **Passed** (`0` errors)
- `npm run lint`: **Passed** (`0` warnings/errors)
- `npm run build`: **Passed** (`/`, `/products`, `/about`, `/contact` built as ISR `Revalidate: 1m`)
- `npx playwright test`: **16 / 16 Passed** (`50.8s` total across Chromium Desktop & Mobile `360px`)

---

## 5. Remaining Bottleneck & Hosting Recommendation
- **Supabase Region Distance:** Your Supabase project (`uvzmjqdhzldjevuqnbwn`) is hosted in `aws-0-us-west-1` (US West), while customers are in Andhra Pradesh, India. While **cached public reads** (`/` / `/products` / `/api/products` / `/api/settings`) are now served at the Vercel Edge in milliseconds, **uncached writes** (`POST /api/orders`, admin mutations, login) still incur US-West network round-trip latency (~1.5–4s per transaction). Keeping Vercel Functions in a US region (`iad1`/`sfo1`) minimizes Vercel-to-Supabase hop time until migrating Supabase to Mumbai (`ap-south-1`).

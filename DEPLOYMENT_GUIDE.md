# Deployment Guide (Vercel + Supabase)

## 1. Prepare Environment Variables on Vercel
In **Vercel Project Settings -> Environment Variables**, configure:
- **Production & Preview** (only where needed):
  - `NEXT_PUBLIC_SITE_URL=https://vani-milk-center-gopuvanipalem.vercel.app`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SHOP_WHATSAPP_NUMBER=917995597719`
- **Production Only (Strict Secrets — keep Preview isolated)**:
  - `DATABASE_URL`
  - `DIRECT_URL`
  - `SUPABASE_SECRET_KEY`
  - `JWT_SECRET`
  - `ADMIN_EMAIL`
  - `ADMIN_PASSWORD_HASH` (or `ADMIN_PASSWORD`)
  - `GOOGLE_MAPS_API_KEY`
  - `CRON_SECRET`
  - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (when configured)

## 2. Apply Supabase Schema & Seed
1. Open Supabase SQL Editor and run `supabase/migrations/001_full_dairy_platform.sql` (or run `npx prisma db push`).
2. Seed baseline catalog via `npm run prisma:seed` or log into `/admin/settings` and click **Sync Default Seed Data**.
3. Verify the exact shop GPS pin, landmark address, today's milk/curd prices, and per-km delivery rate inside `/admin/settings`.

## 3. Deploy to Vercel
Push to `main` (connected to Vercel Git integration) or run:
```bash
vercel --prod
```

## 4. Verify Live Endpoints
- Storefront (`/`), Products (`/products`), Cart (`/cart`), QR Poster (`/qr`), Delivery Portal (`/delivery`), Admin (`/admin`, `noindex`).
- Check `/sitemap.xml` and `/robots.txt` confirm `/admin`, `/delivery`, and `/track` are excluded.
- Optionally configure a Vercel Cron calling `POST /api/subscriptions/generate` daily at 04:00 IST with `Authorization: Bearer <CRON_SECRET>`.

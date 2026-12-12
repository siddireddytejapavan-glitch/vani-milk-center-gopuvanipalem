# API Setup & Environment Variables Guide

Do **not** commit `.env` or `.env.local` files to GitHub, and never embed secret keys in browser bundles, Capacitor APKs, or the Electron desktop app.

## 1. Supabase Setup
- Create or verify your Supabase project (`DATABASE_URL` port `6543` pgbouncer pooler + `DIRECT_URL` port `5432`).
- Copy Project URL -> `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_URL`.
- Copy Publishable / Anon Key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Copy Service Role / Secret Key -> `SUPABASE_SECRET_KEY` (server-side only).
- **Current Status**: `.env.local` references project `uvzmjqdhzldjevuqnbwn`, which returned `ENOTFOUND` during local PostgreSQL checks (`node scripts/test-db-connection.js`). Restore or update `DATABASE_URL`/`DIRECT_URL` from your Supabase Dashboard -> Connect before running `npx prisma db push`.

## 2. Google Maps Platform (Routes API + Distance Matrix)
- Enable **Routes API** and **Distance Matrix API** in Google Cloud Console with billing enabled.
- Create a **server-restricted API key** (restricted by API to Routes API + Distance Matrix API; never use `NEXT_PUBLIC_`).
- Set `GOOGLE_MAPS_API_KEY` in Vercel Environment Variables and `.env.local`.
- **Fallback Behavior**: Without `GOOGLE_MAPS_API_KEY`, `POST /api/delivery/estimate` and `POST /api/orders` display `"Delivery charge will be confirmed on WhatsApp"` when GPS lookup is unavailable, and let orders continue cleanly.
- **Confirmed Shop Pin**: Set the exact shop entrance GPS (`shopLat`, `shopLng`) in `/admin/settings`.

## 3. Admin Auth & Security Secrets
- `JWT_SECRET` — Minimum 32–64 random characters for signing Edge-verified `httpOnly` session cookies (`vani_admin_token` and `vani_delivery_token`).
- `ADMIN_EMAIL` & `ADMIN_PASSWORD_HASH` (or `ADMIN_PASSWORD`) — Initial owner login credentials for `/admin`.
- `CRON_SECRET` — Bearer secret protecting `POST /api/subscriptions/generate` for automated daily scheduling.

## 4. Push Notifications (Firebase Cloud Messaging — Pending Credentials)
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
- Currently **Pending Configuration**: in-app notifications work immediately via PostgreSQL `/api/notifications`, while Web/Android FCM push triggers once Firebase credentials and Android `google-services.json` are added.

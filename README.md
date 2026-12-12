# Vani Milk Center, Gopuvanipalem — Dairy Management & Delivery Platform

Production Next.js 15 (App Router) + React 19 + Tailwind CSS + Prisma + Supabase platform for **Vani Milk Center, Gopuvanipalem, AP 521002** (`https://vani-milk-center-gopuvanipalem.vercel.app/`).

## Key Applications & Routes

1. **Customer Web & Installable PWA** (`/`, `/products`, `/cart`, `/track/[id]`, `/qr`, `/offline`)
   - Multi-language UI: Telugu default (`te`), English (`en`), Hindi (`hi`) with 100% dictionary-driven strings.
   - 3D splash hero animation (`framer-motion`, reduced-motion safe), live IST Open/Closed badge, Today's Milk/Curd strip.
   - Pack-size picker with live price updates, Add to Cart + Buy Now, Function bucket curd WhatsApp form, Monthly Milk Subscriptions (`/api/subscriptions`).
   - Guest + WhatsApp checkout with Landmark, Preferred Time slot, COD/UPI payment selection, GPS pin/Use My Location, server-side route distance & delivery charge calculation (free within 1 km for 1st order, configurable ₹8/km rounded up to ₹5 beyond 1 km).
   - 7-step live order tracking (`/track/[id]`) with active delivery GPS map, ETA, customer notification feed, and Call/WhatsApp shop buttons.

2. **Delivery Partner Mobile Portal** (`/delivery`)
   - Supports Quick Token (`VM-XXXX`), Employee ID + Password sign-in (`/api/delivery/auth/login`), and single-use expiring SHA-256 Invitation Token activation (`/api/delivery/auth/activate`).
   - Full workflow (`Accepted -> Picked up -> Out for delivery -> Delivered`) plus `Rejected` / `Failed` with mandatory reason.
   - Explicit GPS sharing consent + battery-throttled location updates + offline `localStorage` queue auto-flushed on reconnect; stops tracking automatically on completion.

3. **Owner-Only Admin Dashboard** (`/admin`)
   - Overview KPIs, Orders & Delivery Tracking (with charge override & charge tester), Products & Variants, Inventory Stock Alerts, Categories, Subscriptions (+ duplicate-safe daily delivery generator), Delivery Boys & Secure Tokens, Distance Fee Rules, Reports & CSV Export/Print, Audit Logs, In-App Notifications, and Shop Settings.
   - Protected by Edge JWT verification, `httpOnly` cookies, and rate-limited login; never linked on public storefront pages.

4. **Mobile & Desktop Packaging**
   - **Android (Capacitor)**: Separate `capacitor.customer.config.ts` and `capacitor.delivery.config.ts` — see `ANDROID_BUILD_GUIDE.md`.
   - **Windows Desktop (Electron)**: Counter & receipt printing wrapper in `desktop/` — see `DESKTOP_BUILD_GUIDE.md`.

## Local Development

```bash
npm install
npx prisma generate
npm run dev
```

See `PROJECT_AUDIT.md`, `DATABASE_SCHEMA.md`, `API_SETUP.md`, `DEPLOYMENT_GUIDE.md`, and `TEST_REPORT.md` for architecture, database setup, and test status.

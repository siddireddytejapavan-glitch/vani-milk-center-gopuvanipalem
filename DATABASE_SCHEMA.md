# Database Schema — Vani Milk Center Platform

All PostgreSQL tables are defined in `prisma/schema.prisma` and migrated via `supabase/migrations/001_full_dairy_platform.sql` (mirrored in `postgresql-schema.sql`). Row Level Security (RLS) is enabled on all 22 tables.

## Core Tables (22 Total)

1. **`profiles`** (`Profile`) — Linked role profiles (`ADMIN`, `DELIVERY`, `CUSTOMER`) with optional Supabase Auth UUID (`auth_user_id`).
2. **`admin_users`** (`AdminUser`) — Shop owner/admin accounts with `bcryptjs` hashed passwords (`password_hash`).
3. **`customers`** (`Customer`) — Guest/repeat customers tracked by phone (`first_order_at`) for server-side first-order free delivery validation.
4. **`customer_addresses`** (`CustomerAddress`) — Saved customer delivery addresses, landmarks, and GPS coordinates.
5. **`product_categories`** (`ProductCategory`) — Dairy catalog categories (Milk, Curd, Sweets/Sides, Function Buckets).
6. **`products`** (`Product`) — Dairy products linked to categories, images, descriptions, and sort order.
7. **`product_variants`** (`ProductVariant`) — Individual pack sizes (`pack_size`), INR prices (`price` nullable for "Ask on WhatsApp"), and `stock_quantity` (admin-only).
8. **`inventory`** (`Inventory`) — Dedicated inventory tracking with `low_stock_threshold` and `last_restocked_at`.
9. **`delivery_boys`** (`DeliveryBoy`) — Delivery team (`employee_id` like `EMP-001`, name, phone, `assigned_area`, hashed password, `token_code` quick token, `is_on_shift`).
10. **`delivery_boy_tokens`** (`DeliveryBoyToken`) — Single-use expiring invitation tokens stored exclusively as SHA-256 hashes (`token_hash`).
11. **`orders`** (`Order`) — Customer/WhatsApp orders with unique `order_code` (`VMC-XXXX`), server-calculated `distance_km`, `estimated_minutes`, `delivery_charge` snapshot, `subtotal_amount`, `total_amount`, `payment_method` (`COD`/`UPI`), `payment_status`, `status`, timestamps, live `delivery_lat`/`delivery_lng`, and `failure_reason`.
12. **`order_items`** (`OrderItem`) — Line items referencing products and pack sizes at order time.
13. **`delivery_assignments`** (`DeliveryAssignment`) — Assignment ledger between orders and delivery boys (`ASSIGNED`, `ACCEPTED`, `REJECTED`, `DELIVERED`, `FAILED`).
14. **`delivery_locations`** (`DeliveryLocation`) — Historical GPS breadcrumbs recorded during active deliveries only.
15. **`delivery_fee_rules`** (`DeliveryFeeRule`) — Optional custom distance fee slabs (`min_km`, `max_km`, `fee_inr`) managed by admin.
16. **`milk_subscriptions`** (`MilkSubscription`) — Daily milk delivery plans (Cow/Buffalo milk, daily quantity, morning/evening slot, start/end dates, monthly INR total).
17. **`subscription_deliveries`** (`SubscriptionDelivery`) — Daily scheduled subscription delivery records (unique `(subscription_id, delivery_date, slot)` prevents duplicates).
18. **`payments`** (`Payment`) — Payment ledger linked to orders (`COD` / `UPI`, `PENDING` / `PAID`).
19. **`notifications`** (`Notification`) — Scoped in-app notifications (`CUSTOMER`, `DELIVERY`, `ADMIN`).
20. **`shop_settings`** (`ShopSettings`) — Singleton shop settings (today's milk/curd prices, phone, address, landmark, IST hours, exact shop GPS, free km, per-km rate, min charge, max km, repeat free-zone charge).
21. **`audit_logs`** (`AuditLog`) — Immutable log of sensitive admin and delivery mutations.
22. **`reviews`** (`Review`) — Customer reviews and ratings (`is_approved` moderation).

## Applying Migrations to Supabase
Run `supabase/migrations/001_full_dairy_platform.sql` in the **Supabase SQL Editor** (or via `npx prisma db push` once `DIRECT_URL` / `DATABASE_URL` resolves to an active Supabase database), followed by `npm run prisma:seed` or the **"Sync Default Seed Data"** button inside `/admin/settings`.

-- ========================================================================
-- VANI MILK CENTER, GOPUVANIPALEM — FULL SUPABASE POSTGRES MIGRATION
-- All 22 tables + foreign key indexes + strict Row Level Security (RLS)
-- ========================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'DELIVERY_BOY', 'ADMIN')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. admin_users
CREATE TABLE IF NOT EXISTS public.admin_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'ADMIN',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. customers
CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS customers_phone_idx ON public.customers (phone);

-- 4. customer_addresses
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  address TEXT NOT NULL,
  landmark TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS customer_addresses_customer_id_idx ON public.customer_addresses (customer_id);

-- 5. product_categories
CREATE TABLE IF NOT EXISTS public.product_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. products
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES public.product_categories(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quality TEXT NOT NULL DEFAULT 'Fresh Farm Quality',
  image_url TEXT NOT NULL DEFAULT '/images/default-dairy.jpg',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS products_category_id_idx ON public.products (category_id);
CREATE INDEX IF NOT EXISTS products_is_active_idx ON public.products (is_active);

-- 7. product_variants
CREATE TABLE IF NOT EXISTS public.product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  pack_size TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'piece',
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 100 CHECK (stock_quantity >= 0),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS product_variants_product_id_idx ON public.product_variants (product_id);

-- 8. inventory
CREATE TABLE IF NOT EXISTS public.inventory (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL UNIQUE REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity_available INTEGER NOT NULL DEFAULT 100 CHECK (quantity_available >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 15,
  last_restocked_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS inventory_qty_idx ON public.inventory (quantity_available);

-- 9. delivery_boys
CREATE TABLE IF NOT EXISTS public.delivery_boys (
  id TEXT PRIMARY KEY,
  employee_id TEXT UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  address TEXT,
  assigned_area TEXT,
  photo_url TEXT,
  password_hash TEXT,
  token_code TEXT UNIQUE,
  token_active BOOLEAN NOT NULL DEFAULT TRUE,
  token_created_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_on_shift BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS delivery_boys_token_code_idx ON public.delivery_boys (token_code);
CREATE INDEX IF NOT EXISTS delivery_boys_employee_id_idx ON public.delivery_boys (employee_id);
CREATE INDEX IF NOT EXISTS delivery_boys_is_active_idx ON public.delivery_boys (is_active);

-- 10. delivery_boy_tokens (single-use hashed expiring activation tokens)
CREATE TABLE IF NOT EXISTS public.delivery_boy_tokens (
  id TEXT PRIMARY KEY,
  delivery_boy_id TEXT NOT NULL REFERENCES public.delivery_boys(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS delivery_boy_tokens_boy_idx ON public.delivery_boy_tokens (delivery_boy_id);

-- 11. orders
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  customer_id TEXT REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  address TEXT NOT NULL,
  landmark TEXT,
  preferred_time TEXT,
  notes TEXT,
  subtotal_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  distance_km DOUBLE PRECISION,
  estimated_minutes INTEGER,
  delivery_charge NUMERIC(10, 2) NOT NULL DEFAULT 0,
  delivery_charge_overridden BOOLEAN NOT NULL DEFAULT FALSE,
  is_first_order BOOLEAN NOT NULL DEFAULT TRUE,
  total_amount NUMERIC(10, 2) NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'COD',
  payment_status TEXT NOT NULL DEFAULT 'PENDING',
  upi_transaction_ref TEXT,
  payment_screenshot_url TEXT,
  payment_confirmed_at TIMESTAMPTZ,
  payment_verified_by TEXT,
  payment_verified_at TIMESTAMPTZ,
  payment_verification_notes TEXT,
  idempotency_key TEXT UNIQUE,
  customer_lat DOUBLE PRECISION,
  customer_lng DOUBLE PRECISION,
  shop_lat DOUBLE PRECISION,
  shop_lng DOUBLE PRECISION,
  delivery_lat DOUBLE PRECISION,
  delivery_lng DOUBLE PRECISION,
  delivery_updated_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Placed',
  failure_reason TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  packed_at TIMESTAMPTZ,
  out_for_delivery_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  is_function_order BOOLEAN NOT NULL DEFAULT FALSE,
  delivery_boy_id TEXT REFERENCES public.delivery_boys(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS orders_order_code_idx ON public.orders (order_code);
CREATE INDEX IF NOT EXISTS orders_customer_id_idx ON public.orders (customer_id);
CREATE INDEX IF NOT EXISTS orders_customer_phone_idx ON public.orders (customer_phone);
CREATE INDEX IF NOT EXISTS orders_delivery_boy_id_idx ON public.orders (delivery_boy_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON public.orders (status);
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON public.orders (status, created_at);
CREATE INDEX IF NOT EXISTS orders_payment_method_status_idx ON public.orders (payment_method, payment_status);
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON public.orders (created_at);

-- 12. order_items
CREATE TABLE IF NOT EXISTS public.order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id TEXT REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  pack_size TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL,
  total_price NUMERIC(10, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);

-- 13. delivery_assignments
CREATE TABLE IF NOT EXISTS public.delivery_assignments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  delivery_boy_id TEXT NOT NULL REFERENCES public.delivery_boys(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'ASSIGNED',
  failure_reason TEXT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS delivery_assignments_order_id_idx ON public.delivery_assignments (order_id);
CREATE INDEX IF NOT EXISTS delivery_assignments_boy_id_idx ON public.delivery_assignments (delivery_boy_id);

-- 14. delivery_locations
CREATE TABLE IF NOT EXISTS public.delivery_locations (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES public.orders(id) ON DELETE SET NULL,
  delivery_boy_id TEXT NOT NULL REFERENCES public.delivery_boys(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  accuracy_m DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS delivery_locations_order_id_idx ON public.delivery_locations (order_id);
CREATE INDEX IF NOT EXISTS delivery_locations_boy_id_idx ON public.delivery_locations (delivery_boy_id);
CREATE INDEX IF NOT EXISTS delivery_locations_recorded_at_idx ON public.delivery_locations (recorded_at);

-- 15. delivery_fee_rules
CREATE TABLE IF NOT EXISTS public.delivery_fee_rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  min_km DOUBLE PRECISION NOT NULL,
  max_km DOUBLE PRECISION NOT NULL,
  fee_inr NUMERIC(10, 2) NOT NULL,
  is_first_only BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS delivery_fee_rules_active_idx ON public.delivery_fee_rules (is_active);

-- 16. milk_subscriptions
CREATE TABLE IF NOT EXISTS public.milk_subscriptions (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES public.customers(id) ON DELETE SET NULL,
  product_id TEXT REFERENCES public.products(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  address TEXT NOT NULL,
  milk_type TEXT NOT NULL DEFAULT 'Cow & Buffalo Milk',
  daily_qty_label TEXT NOT NULL DEFAULT '1 Litre',
  delivery_slot TEXT NOT NULL DEFAULT 'Morning',
  monthly_amount NUMERIC(10, 2) NOT NULL DEFAULT 2100,
  payment_status TEXT NOT NULL DEFAULT 'PENDING',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS milk_subscriptions_phone_idx ON public.milk_subscriptions (customer_phone);
CREATE INDEX IF NOT EXISTS milk_subscriptions_status_idx ON public.milk_subscriptions (status);

-- 17. subscription_deliveries
CREATE TABLE IF NOT EXISTS public.subscription_deliveries (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL REFERENCES public.milk_subscriptions(id) ON DELETE CASCADE,
  delivery_date DATE NOT NULL,
  slot TEXT NOT NULL DEFAULT 'Morning',
  status TEXT NOT NULL DEFAULT 'SCHEDULED',
  delivered_at TIMESTAMPTZ,
  UNIQUE (subscription_id, delivery_date, slot)
);
CREATE INDEX IF NOT EXISTS subscription_deliveries_date_idx ON public.subscription_deliveries (delivery_date);

-- 18. payments
CREATE TABLE IF NOT EXISTS public.payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL DEFAULT 'COD',
  amount_inr NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  provider_ref TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS payments_order_id_idx ON public.payments (order_id);

-- 19. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  target_role TEXT NOT NULL,
  target_id TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  order_code TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_target_idx ON public.notifications (target_role, target_id);
CREATE INDEX IF NOT EXISTS notifications_created_idx ON public.notifications (created_at);

-- 20. shop_settings
CREATE TABLE IF NOT EXISTS public.shop_settings (
  id TEXT PRIMARY KEY DEFAULT 'default-settings',
  shop_name TEXT NOT NULL DEFAULT 'Vani Milk Center, Gopuvanipalem',
  phone TEXT NOT NULL DEFAULT '7995597719',
  whatsapp_number TEXT NOT NULL DEFAULT '917995597719',
  address TEXT NOT NULL DEFAULT 'Main Road, Gopuvanipalem, Andhra Pradesh 521002 (Plus Code: 659J+CX2)',
  landmark TEXT NOT NULL DEFAULT 'Main Road, Near Village Center, Gopuvanipalem',
  opening_hours TEXT NOT NULL DEFAULT '5:00 AM – 10:00 PM',
  open_hour INTEGER NOT NULL DEFAULT 5,
  close_hour INTEGER NOT NULL DEFAULT 22,
  google_maps_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002',
  google_review_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002',
  logo_url TEXT NOT NULL DEFAULT '/images/shop-logo.svg',
  about_description TEXT NOT NULL DEFAULT 'Family-run dairy in Gopuvanipalem serving pure cow and buffalo milk, thick set curd, and function curd buckets every day.',
  banner_text TEXT NOT NULL DEFAULT 'Fresh milk and curd, every day',
  today_milk_price NUMERIC(10, 2) NOT NULL DEFAULT 70,
  today_curd_price NUMERIC(10, 2) NOT NULL DEFAULT 70,
  shop_lat DOUBLE PRECISION NOT NULL DEFAULT 16.4307,
  shop_lng DOUBLE PRECISION NOT NULL DEFAULT 81.1167,
  free_delivery_km DOUBLE PRECISION NOT NULL DEFAULT 1,
  per_km_rate NUMERIC(10, 2) NOT NULL DEFAULT 8,
  min_delivery_charge NUMERIC(10, 2) NOT NULL DEFAULT 10,
  max_delivery_km DOUBLE PRECISION NOT NULL DEFAULT 10,
  repeat_free_zone_charge NUMERIC(10, 2) NOT NULL DEFAULT 0,
  allow_guest_checkout BOOLEAN NOT NULL DEFAULT TRUE,
  upi_qr_image_url TEXT NOT NULL DEFAULT '/images/shop-upi-qr.jpg',
  upi_id TEXT,
  upi_recipient_name TEXT NOT NULL DEFAULT 'Vani Milk Center',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor_role TEXT NOT NULL,
  actor_id TEXT REFERENCES public.admin_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON public.audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON public.audit_logs (created_at);

-- 22. reviews
CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  author_name TEXT NOT NULL,
  village TEXT NOT NULL DEFAULT 'Gopuvanipalem',
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS reviews_approved_idx ON public.reviews (is_approved);

-- ========================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_boys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_boy_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_fee_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milk_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Public read-only catalogue & approved reviews (no private/stock data via anon)
CREATE POLICY "Public read categories" ON public.product_categories FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Public read active products" ON public.products FOR SELECT TO anon, authenticated USING (is_active = TRUE);
CREATE POLICY "Public read active variants" ON public.product_variants FOR SELECT TO anon, authenticated USING (is_available = TRUE);
CREATE POLICY "Public read shop settings" ON public.shop_settings FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Public read approved reviews" ON public.reviews FOR SELECT TO anon, authenticated USING (is_approved = TRUE);
CREATE POLICY "Public read delivery rules" ON public.delivery_fee_rules FOR SELECT TO anon, authenticated USING (is_active = TRUE);

-- Authenticated user profile isolation
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid())::text = user_id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid())::text = user_id) WITH CHECK ((select auth.uid())::text = user_id);

-- 23. app_releases
CREATE TABLE IF NOT EXISTS public.app_releases (
  id TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  build_id TEXT NOT NULL,
  min_supported_version TEXT NOT NULL DEFAULT '1.0.0',
  release_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deployed_by TEXT,
  deployed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_releases_active ON public.app_releases(is_active, deployed_at);
ALTER TABLE public.app_releases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active app releases" ON public.app_releases FOR SELECT TO anon, authenticated USING (is_active = TRUE);

-- All privileged mutations and private tables (orders, delivery_boys, delivery_boy_tokens,
-- inventory, audit_logs, payments, notifications) are accessed exclusively via server-side
-- Prisma / Supabase secret client after server-verified RBAC checks.

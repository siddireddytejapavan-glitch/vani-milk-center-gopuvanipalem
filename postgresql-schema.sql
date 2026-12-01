-- ========================================================================
-- VANI MILK CENTER, GOPUVANIPALEM
-- Supabase PostgreSQL Schema & Initial Seed
-- ========================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ADMIN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL UNIQUE,
    "slug" TEXT NOT NULL UNIQUE,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Product" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quality" TEXT NOT NULL DEFAULT 'Fresh Farm Quality',
    "imageUrl" TEXT NOT NULL DEFAULT '/images/default-dairy.jpg',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Product_categoryId_idx" ON "Product"("categoryId");
CREATE INDEX IF NOT EXISTS "Product_isActive_idx" ON "Product"("isActive");

CREATE TABLE IF NOT EXISTS "ProductVariant" (
    "id" TEXT PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "packSize" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "price" DOUBLE PRECISION NOT NULL,
    "stockQuantity" INTEGER NOT NULL DEFAULT 100,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ProductVariant_productId_idx" ON "ProductVariant"("productId");

CREATE TABLE IF NOT EXISTS "DeliveryBoy" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "tokenCode" TEXT UNIQUE,
    "tokenActive" BOOLEAN NOT NULL DEFAULT true,
    "tokenCreatedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "DeliveryBoy_tokenCode_idx" ON "DeliveryBoy"("tokenCode");
CREATE INDEX IF NOT EXISTS "DeliveryBoy_isActive_idx" ON "DeliveryBoy"("isActive");

CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT PRIMARY KEY,
    "orderCode" TEXT NOT NULL UNIQUE,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "notes" TEXT,
    "subtotalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "distanceKm" DOUBLE PRECISION,
    "deliveryCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deliveryChargeOverridden" BOOLEAN NOT NULL DEFAULT false,
    "isFirstOrder" BOOLEAN NOT NULL DEFAULT true,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "customerLat" DOUBLE PRECISION,
    "customerLng" DOUBLE PRECISION,
    "shopLat" DOUBLE PRECISION,
    "shopLng" DOUBLE PRECISION,
    "deliveryLat" DOUBLE PRECISION,
    "deliveryLng" DOUBLE PRECISION,
    "deliveryUpdatedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'Placed',
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "packedAt" TIMESTAMP(3),
    "outForDeliveryAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "isFunctionOrder" BOOLEAN NOT NULL DEFAULT false,
    "deliveryBoyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Order_deliveryBoyId_fkey" FOREIGN KEY ("deliveryBoyId") REFERENCES "DeliveryBoy"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Order_orderCode_idx" ON "Order"("orderCode");
CREATE INDEX IF NOT EXISTS "Order_customerPhone_idx" ON "Order"("customerPhone");
CREATE INDEX IF NOT EXISTS "Order_deliveryBoyId_idx" ON "Order"("deliveryBoyId");
CREATE INDEX IF NOT EXISTS "Order_status_idx" ON "Order"("status");
CREATE INDEX IF NOT EXISTS "Order_createdAt_idx" ON "Order"("createdAt");

CREATE TABLE IF NOT EXISTS "OrderItem" (
    "id" TEXT PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "variantId" TEXT,
    "productName" TEXT NOT NULL,
    "packSize" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "totalPrice" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");

CREATE TABLE IF NOT EXISTS "ShopSettings" (
    "id" TEXT PRIMARY KEY DEFAULT 'default-settings',
    "shopName" TEXT NOT NULL DEFAULT 'Vani Milk Center, Gopuvanipalem',
    "phone" TEXT NOT NULL DEFAULT '7995597719',
    "whatsappNumber" TEXT NOT NULL DEFAULT '917995597719',
    "address" TEXT NOT NULL DEFAULT 'Main Road, Gopuvanipalem, Andhra Pradesh 521002 (Plus Code: 659J+CX2)',
    "landmark" TEXT NOT NULL DEFAULT 'Main Road, Near Village Center, Gopuvanipalem',
    "openingHours" TEXT NOT NULL DEFAULT '5:00 AM – 10:00 PM',
    "openHour" INTEGER NOT NULL DEFAULT 5,
    "closeHour" INTEGER NOT NULL DEFAULT 22,
    "googleMapsUrl" TEXT NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002',
    "googleReviewUrl" TEXT NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002',
    "logoUrl" TEXT NOT NULL DEFAULT '/images/shop-logo.svg',
    "aboutDescription" TEXT NOT NULL DEFAULT 'Family-run dairy in Gopuvanipalem serving pure cow and buffalo milk, thick set curd, and function curd buckets every day.',
    "bannerText" TEXT NOT NULL DEFAULT 'Fresh milk and curd, every day',
    "todayMilkPrice" DOUBLE PRECISION NOT NULL DEFAULT 70,
    "todayCurdPrice" DOUBLE PRECISION NOT NULL DEFAULT 70,
    "shopLat" DOUBLE PRECISION NOT NULL DEFAULT 16.4307,
    "shopLng" DOUBLE PRECISION NOT NULL DEFAULT 81.1167,
    "freeDeliveryKm" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "perKmRate" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "minDeliveryCharge" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "maxDeliveryKm" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "repeatFreeZoneCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security on all public tables (server uses Prisma/service connection)
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductVariant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DeliveryBoy" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShopSettings" ENABLE ROW LEVEL SECURITY;

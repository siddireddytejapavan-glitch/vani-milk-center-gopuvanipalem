import { unstable_cache } from 'next/cache';
import { prisma, isDatabaseConfigured } from './db';

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  displayOrder: number;
}

export interface VariantData {
  id: string;
  productId: string;
  packSize: string;
  unit: string;
  price: number;
  stockQuantity: number;
  isAvailable: boolean;
}

export interface PublicVariantData {
  id: string;
  productId: string;
  packSize: string;
  unit: string;
  price: number;
  isAvailable: boolean;
  inStock: boolean;
}

export interface ProductData {
  id: string;
  name: string;
  categoryId: string;
  category?: CategoryData;
  description: string;
  quality: string;
  imageUrl: string;
  isActive: boolean;
  isFeatured: boolean;
  variants: VariantData[];
}

export interface PublicProductData {
  id: string;
  name: string;
  categoryId: string;
  category?: CategoryData;
  description: string;
  quality: string;
  imageUrl: string;
  isActive: boolean;
  isFeatured: boolean;
  variants: PublicVariantData[];
}

export interface ShopSettingsData {
  id: string;
  shopName: string;
  phone: string;
  whatsappNumber: string;
  address: string;
  landmark: string;
  openingHours: string;
  openHour: number;
  closeHour: number;
  googleMapsUrl: string;
  googleReviewUrl: string;
  logoUrl: string;
  aboutDescription: string;
  bannerText: string;
  todayMilkPrice: number;
  todayCurdPrice: number;
  shopLat: number;
  shopLng: number;
  freeDeliveryKm: number;
  perKmRate: number;
  minDeliveryCharge: number;
  maxDeliveryKm: number;
  repeatFreeZoneCharge: number;
  upiQrImageUrl?: string;
  upiId?: string | null;
  upiRecipientName?: string | null;
}

export const DEFAULT_SHOP_SETTINGS: ShopSettingsData = {
  id: 'default-settings',
  shopName: 'Vani Milk Center, Gopuvanipalem',
  phone: '7995597719',
  whatsappNumber: '917995597719',
  address: 'Main Road, Gopuvanipalem, Andhra Pradesh 521002 (Plus Code: 659J+CX2)',
  landmark: 'Main Road, Near Village Center, Gopuvanipalem',
  openingHours: '5:00 AM – 10:00 PM',
  openHour: 5,
  closeHour: 22,
  googleMapsUrl:
    'https://www.google.com/maps/search/?api=1&query=659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002',
  googleReviewUrl:
    'https://www.google.com/maps/search/?api=1&query=659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002',
  logoUrl: '/images/shop-logo.svg',
  aboutDescription:
    'Family-run dairy in Gopuvanipalem serving pure cow and buffalo milk, thick set curd, and function curd buckets every day.',
  bannerText: 'Fresh milk and curd, every day',
  todayMilkPrice: 70,
  todayCurdPrice: 70,
  shopLat: 16.4307,
  shopLng: 81.1167,
  freeDeliveryKm: 1,
  perKmRate: 8,
  minDeliveryCharge: 10,
  maxDeliveryKm: 10,
  repeatFreeZoneCharge: 0,
  upiQrImageUrl: '/images/shop-upi-qr.jpg',
  upiId: null,
  upiRecipientName: 'Vani Milk Center',
};

export const DEFAULT_CATEGORIES: CategoryData[] = [
  { id: 'cat-milk', name: 'Milk', slug: 'milk', displayOrder: 1 },
  { id: 'cat-curd', name: 'Curd', slug: 'curd', displayOrder: 2 },
  { id: 'cat-buttermilk', name: 'Buttermilk', slug: 'buttermilk', displayOrder: 3 },
  { id: 'cat-lassi', name: 'Lassi', slug: 'lassi', displayOrder: 4 },
  { id: 'cat-other', name: 'Ghee & More', slug: 'other', displayOrder: 5 },
];

export const DEFAULT_PRODUCTS: ProductData[] = [
  {
    id: 'prod-milk',
    name: 'Fresh Farm Milk',
    categoryId: 'cat-milk',
    category: DEFAULT_CATEGORIES[0],
    description: '100% pure cow and buffalo milk collected fresh twice daily.',
    quality: 'Fresh Daily',
    imageUrl: '/images/products/fresh-milk.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-milk-250', productId: 'prod-milk', packSize: '250 ml', unit: 'packet', price: 18, stockQuantity: 100, isAvailable: true },
      { id: 'var-milk-500', productId: 'prod-milk', packSize: '500 ml', unit: 'packet', price: 35, stockQuantity: 150, isAvailable: true },
      { id: 'var-milk-1l', productId: 'prod-milk', packSize: '1 Litre', unit: 'packet', price: 70, stockQuantity: 120, isAvailable: true },
    ],
  },
  {
    id: 'prod-curd',
    name: 'Traditional Thick Curd',
    categoryId: 'cat-curd',
    category: DEFAULT_CATEGORIES[1],
    description: 'Rich, thick, naturally set curd prepared fresh every day.',
    quality: 'Thick Set',
    imageUrl: '/images/products/fresh-curd.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-curd-250', productId: 'prod-curd', packSize: '250 ml', unit: 'cup', price: 20, stockQuantity: 80, isAvailable: true },
      { id: 'var-curd-500', productId: 'prod-curd', packSize: '500 ml', unit: 'packet', price: 35, stockQuantity: 100, isAvailable: true },
      { id: 'var-curd-1kg', productId: 'prod-curd', packSize: '1 kg', unit: 'packet', price: 70, stockQuantity: 60, isAvailable: true },
    ],
  },
  {
    id: 'prod-curd-bucket',
    name: 'Curd Buckets (Functions)',
    categoryId: 'cat-curd',
    category: DEFAULT_CATEGORIES[1],
    description: 'Thick curd in sturdy food-grade buckets for weddings, ceremonies, and catering.',
    quality: 'Function Pack',
    imageUrl: '/images/products/curd-bucket.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-cb-5kg', productId: 'prod-curd-bucket', packSize: '5 kg bucket', unit: 'bucket', price: 350, stockQuantity: 30, isAvailable: true },
      { id: 'var-cb-10kg', productId: 'prod-curd-bucket', packSize: '10 kg bucket', unit: 'bucket', price: 700, stockQuantity: 25, isAvailable: true },
      { id: 'var-cb-20kg', productId: 'prod-curd-bucket', packSize: '20 kg bucket', unit: 'bucket', price: 1380, stockQuantity: 15, isAvailable: true },
    ],
  },
  {
    id: 'prod-buttermilk',
    name: 'Spiced Buttermilk',
    categoryId: 'cat-buttermilk',
    category: DEFAULT_CATEGORIES[2],
    description: 'Freshly churned buttermilk with roasted cumin, ginger, and green chilli.',
    quality: 'Freshly Churned',
    imageUrl: '/images/products/buttermilk.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-bm-250', productId: 'prod-buttermilk', packSize: '250 ml', unit: 'pouch', price: 15, stockQuantity: 80, isAvailable: true },
      { id: 'var-bm-500', productId: 'prod-buttermilk', packSize: '500 ml', unit: 'bottle', price: 25, stockQuantity: 60, isAvailable: true },
      { id: 'var-bm-1l', productId: 'prod-buttermilk', packSize: '1 Litre', unit: 'bottle', price: 45, stockQuantity: 40, isAvailable: true },
    ],
  },
  {
    id: 'prod-lassi',
    name: 'Sweet Malai Lassi',
    categoryId: 'cat-lassi',
    category: DEFAULT_CATEGORIES[3],
    description: 'Thick, creamy sweet lassi topped with fresh malai and cardamom.',
    quality: 'Creamy Malai',
    imageUrl: '/images/products/lassi.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-lassi-250', productId: 'prod-lassi', packSize: '250 ml', unit: 'glass', price: 25, stockQuantity: 60, isAvailable: true },
      { id: 'var-lassi-500', productId: 'prod-lassi', packSize: '500 ml', unit: 'bottle', price: 45, stockQuantity: 50, isAvailable: true },
      { id: 'var-lassi-1l', productId: 'prod-lassi', packSize: '1 Litre', unit: 'bottle', price: 85, stockQuantity: 30, isAvailable: true },
    ],
  },
  {
    id: 'prod-paneer',
    name: 'Fresh Malai Paneer',
    categoryId: 'cat-other',
    category: DEFAULT_CATEGORIES[4],
    description: 'Soft paneer crafted daily from whole buffalo milk.',
    quality: 'Pure Paneer',
    imageUrl: '/images/products/fresh-paneer.jpg',
    isActive: true,
    isFeatured: false,
    variants: [
      { id: 'var-paneer-200', productId: 'prod-paneer', packSize: '200 g', unit: 'pack', price: 85, stockQuantity: 40, isAvailable: true },
      { id: 'var-paneer-500', productId: 'prod-paneer', packSize: '500 g', unit: 'pack', price: 200, stockQuantity: 30, isAvailable: true },
      { id: 'var-paneer-1kg', productId: 'prod-paneer', packSize: '1 kg', unit: 'block', price: 390, stockQuantity: 20, isAvailable: true },
    ],
  },
  {
    id: 'prod-ghee',
    name: 'Pure Desi Cow Ghee',
    categoryId: 'cat-other',
    category: DEFAULT_CATEGORIES[4],
    description: 'Aromatic granular ghee prepared in traditional style.',
    quality: 'Pure Bilona',
    imageUrl: '/images/products/desi-ghee.jpg',
    isActive: true,
    isFeatured: false,
    variants: [
      { id: 'var-ghee-250', productId: 'prod-ghee', packSize: '250 ml', unit: 'jar', price: 220, stockQuantity: 30, isAvailable: true },
      { id: 'var-ghee-500', productId: 'prod-ghee', packSize: '500 ml', unit: 'jar', price: 420, stockQuantity: 25, isAvailable: true },
      { id: 'var-ghee-1l', productId: 'prod-ghee', packSize: '1 Litre', unit: 'tin', price: 820, stockQuantity: 20, isAvailable: true },
    ],
  },
  {
    id: 'prod-chapatis',
    name: 'Ajay Chapatis',
    categoryId: 'cat-other',
    category: DEFAULT_CATEGORIES[4],
    description: 'Soft ready-to-heat home-style chapatis with no preservatives.',
    quality: 'Ready to Heat',
    imageUrl: '/images/products/ajay-chapatis.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-chap-5', productId: 'prod-chapatis', packSize: '5 Pieces Pack', unit: 'packet', price: 40, stockQuantity: 50, isAvailable: true },
      { id: 'var-chap-10', productId: 'prod-chapatis', packSize: '10 Pieces Pack', unit: 'packet', price: 75, stockQuantity: 50, isAvailable: true },
    ],
  },
  {
    id: 'prod-sweet-bun',
    name: "Nanda's Fruit Sweet Bun",
    categoryId: 'cat-other',
    category: DEFAULT_CATEGORIES[4],
    description: 'Soft bakery sweet buns with tutti-frutti, great with milk or tea.',
    quality: 'Fresh Bakery',
    imageUrl: '/images/products/fruit-sweet-bun.jpg',
    isActive: true,
    isFeatured: true,
    variants: [
      { id: 'var-bun-6', productId: 'prod-sweet-bun', packSize: '6 Pieces Pack', unit: 'box', price: 50, stockQuantity: 40, isAvailable: true },
    ],
  },
];

/** Strip internal stock quantities before passing products to public client components or APIs. */
export function sanitizeProductForPublic(product: ProductData): PublicProductData {
  return {
    id: product.id,
    name: product.name,
    categoryId: product.categoryId,
    category: product.category,
    description: product.description,
    quality: product.quality,
    imageUrl: product.imageUrl,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    variants: (product.variants || []).map((v) => ({
      id: v.id,
      productId: v.productId,
      packSize: v.packSize,
      unit: v.unit,
      price: v.price,
      isAvailable: v.isAvailable,
      inStock: Boolean(v.isAvailable && v.stockQuantity > 0),
    })),
  };
}

const fetchShopSettingsCached = unstable_cache(
  async (): Promise<ShopSettingsData> => {
    const settings = await prisma.shopSettings.findUnique({
      where: { id: 'default-settings' },
      select: {
        id: true,
        shopName: true,
        phone: true,
        whatsappNumber: true,
        address: true,
        landmark: true,
        openingHours: true,
        openHour: true,
        closeHour: true,
        googleMapsUrl: true,
        googleReviewUrl: true,
        logoUrl: true,
        aboutDescription: true,
        bannerText: true,
        todayMilkPrice: true,
        todayCurdPrice: true,
        shopLat: true,
        shopLng: true,
        freeDeliveryKm: true,
        perKmRate: true,
        minDeliveryCharge: true,
        maxDeliveryKm: true,
        repeatFreeZoneCharge: true,
        upiQrImageUrl: true,
        upiId: true,
        upiRecipientName: true,
      },
    });
    if (!settings) {
      return DEFAULT_SHOP_SETTINGS;
    }
    return {
      ...DEFAULT_SHOP_SETTINGS,
      ...(settings as Partial<ShopSettingsData>),
    };
  },
  ['shop-settings-v1'],
  { revalidate: 60, tags: ['settings'] }
);

export async function getShopSettings(): Promise<ShopSettingsData> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_SHOP_SETTINGS;
  }
  try {
    return await fetchShopSettingsCached();
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Database query for shop settings failed, using defaults:', (error as Error)?.message || error);
    }
  }
  return DEFAULT_SHOP_SETTINGS;
}

const PRODUCT_PUBLIC_SELECT = {
  id: true,
  name: true,
  categoryId: true,
  description: true,
  quality: true,
  imageUrl: true,
  isActive: true,
  isFeatured: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      displayOrder: true,
    },
  },
  variants: {
    select: {
      id: true,
      productId: true,
      packSize: true,
      unit: true,
      price: true,
      stockQuantity: true,
      isAvailable: true,
    },
    orderBy: { price: 'asc' as const },
  },
};

const fetchFullCatalogCached = unstable_cache(
  async (): Promise<{
    products: PublicProductData[];
    categories: CategoryData[];
  }> => {
    const [dbProducts, dbCategories] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        select: PRODUCT_PUBLIC_SELECT,
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.category.findMany({
        select: { id: true, name: true, slug: true, displayOrder: true },
        orderBy: { displayOrder: 'asc' },
      }),
    ]);

    return {
      products: (dbProducts as unknown as ProductData[]).map(sanitizeProductForPublic),
      categories:
        dbCategories && dbCategories.length > 0
          ? (dbCategories as CategoryData[])
          : DEFAULT_CATEGORIES,
    };
  },
  ['public-catalog-v1'],
  { revalidate: 60, tags: ['catalog'] }
);

export async function getFeaturedProductsAndCategories(): Promise<{
  products: PublicProductData[];
  categories: CategoryData[];
}> {
  if (!isDatabaseConfigured()) {
    const featured = DEFAULT_PRODUCTS.filter((p) => p.isActive && p.isFeatured);
    const list = featured.length > 0 ? featured : DEFAULT_PRODUCTS;
    return {
      products: list.map(sanitizeProductForPublic),
      categories: DEFAULT_CATEGORIES,
    };
  }

  try {
    const { products, categories } = await fetchFullCatalogCached();
    const activeCategoryIds = new Set(products.map((p) => p.categoryId));
    const filteredCategories = categories.filter((c) => activeCategoryIds.has(c.id));

    return {
      products,
      categories: filteredCategories.length > 0 ? filteredCategories : DEFAULT_CATEGORIES,
    };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Database query for featured products failed, using defaults:', (error as Error)?.message || error);
    }
  }

  const featured = DEFAULT_PRODUCTS.filter((p) => p.isActive && p.isFeatured);
  const list = featured.length > 0 ? featured : DEFAULT_PRODUCTS;
  return {
    products: list.map(sanitizeProductForPublic),
    categories: DEFAULT_CATEGORIES,
  };
}

function getFilteredFallbackProducts(categorySlug?: string, search?: string) {
  let filtered = DEFAULT_PRODUCTS.filter((p) => p.isActive);

  if (categorySlug && categorySlug !== 'all') {
    filtered = filtered.filter((p) => p.category?.slug === categorySlug);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.quality.toLowerCase().includes(q) ||
        p.variants.some((v) => v.packSize.toLowerCase().includes(q))
    );
  }

  return {
    products: filtered.map(sanitizeProductForPublic),
    categories: DEFAULT_CATEGORIES,
  };
}

export async function getAllProductsAndCategories(
  categorySlug?: string,
  search?: string
): Promise<{
  products: PublicProductData[];
  categories: CategoryData[];
}> {
  if (!isDatabaseConfigured()) {
    return getFilteredFallbackProducts(categorySlug, search);
  }

  try {
    const full = await fetchFullCatalogCached();
    let products = full.products;

    if (categorySlug && categorySlug !== 'all') {
      products = products.filter((p) => p.category?.slug === categorySlug);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.quality.toLowerCase().includes(q) ||
          p.variants.some((v) => v.packSize.toLowerCase().includes(q))
      );
    }

    return {
      products,
      categories: full.categories,
    };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Database query for all products failed, using defaults:', (error as Error)?.message || error);
    }
  }

  return getFilteredFallbackProducts(categorySlug, search);
}

// Admin-only: Returns ALL products (including inactive & exact stockQuantity)
export async function getAllProductsAndCategoriesForAdmin(): Promise<{
  products: ProductData[];
  categories: CategoryData[];
}> {
  if (!isDatabaseConfigured()) {
    return {
      products: DEFAULT_PRODUCTS,
      categories: DEFAULT_CATEGORIES,
    };
  }

  try {
    const [dbProducts, dbCategories] = await Promise.all([
      prisma.product.findMany({
        include: {
          category: true,
          variants: {
            orderBy: { price: 'asc' },
          },
        },
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.category.findMany({
        orderBy: { displayOrder: 'asc' },
      }),
    ]);

    return {
      products: dbProducts as unknown as ProductData[],
      categories: dbCategories && dbCategories.length > 0 ? (dbCategories as CategoryData[]) : DEFAULT_CATEGORIES,
    };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Database query for admin products failed, using defaults:', (error as Error)?.message || error);
    }
  }

  return {
    products: DEFAULT_PRODUCTS,
    categories: DEFAULT_CATEGORIES,
  };
}

export function findFallbackVariant(variantId: string): { variant: VariantData; product: ProductData } | null {
  for (const p of DEFAULT_PRODUCTS) {
    const v = p.variants.find((item) => item.id === variantId);
    if (v) {
      return { variant: v, product: p };
    }
  }
  return null;
}

import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import {
  getAllProductsAndCategories,
  getAllProductsAndCategoriesForAdmin,
} from '@/lib/catalog';
import { alertProductUpdated } from '@/lib/email';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const categorySlug = searchParams.get('category') || undefined;
  const search = searchParams.get('search') || undefined;
  const isAdmin = searchParams.get('admin') === 'true';

  if (isAdmin) {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const data = await getAllProductsAndCategoriesForAdmin();
    const res = NextResponse.json(data);
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res;
  }

  const data = await getAllProductsAndCategories(categorySlug, search);
  const res = NextResponse.json(data);
  res.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  return res;
}

export async function POST(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: 'Database is not configured. Products cannot be created without a database connection.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const {
      name,
      categoryId,
      description,
      quality,
      imageUrl,
      isActive = true,
      isFeatured = false,
      variants = [],
    } = body;

    if (!name || !categoryId || !description) {
      return NextResponse.json(
        { error: 'Name, category, and description are required' },
        { status: 400 }
      );
    }

    if (!variants || variants.length === 0) {
      return NextResponse.json(
        { error: 'At least one variant/pack size is required' },
        { status: 400 }
      );
    }

    // Resolve valid category by ID, slug, or fallback to first available category
    let validCategory = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!validCategory) {
      const normalizedSlug = categoryId.replace(/^cat-/, '').toLowerCase();
      validCategory = await prisma.category.findFirst({
        where: {
          OR: [
            { slug: normalizedSlug },
            { name: { contains: normalizedSlug, mode: 'insensitive' } },
            { slug: categoryId.toLowerCase() },
          ],
        },
      });
    }

    if (!validCategory) {
      validCategory = await prisma.category.findFirst({
        orderBy: { displayOrder: 'asc' },
      });
    }

    const targetCategoryId = validCategory ? validCategory.id : categoryId;

    // Create product and its variants in a single transaction
    const newProduct = await prisma.product.create({
      data: {
        name,
        categoryId: targetCategoryId,
        description,
        quality: quality || 'Fresh Quality Dairy',
        imageUrl: imageUrl || '/images/default-dairy.jpg',
        isActive: Boolean(isActive),
        isFeatured: Boolean(isFeatured),
        variants: {
          create: variants.map((v: any) => ({
            packSize: v.packSize,
            unit: v.unit || 'unit',
            price: parseFloat(v.price) || 0,
            stockQuantity: parseInt(v.stockQuantity, 10) || 0,
            isAvailable: v.isAvailable !== false,
          })),
        },
      },
      include: {
        category: true,
        variants: true,
      },
    });

    // Invalidate customer storefront and admin products page caches
    revalidateTag('catalog');
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath('/admin/products');

    // Dispatch email alert to shop owner (non-blocking)
    alertProductUpdated({
      action: 'CREATED',
      productName: newProduct.name,
      productId: newProduct.id,
      categoryName: newProduct.category?.name,
      variants: newProduct.variants.map((v: any) => ({
        packSize: v.packSize,
        price: v.price,
        stockQuantity: v.stockQuantity,
      })),
      adminName: admin.name,
      adminEmail: admin.email,
    }).catch((e) => console.warn('Product alert email failed:', e));

    const res = NextResponse.json(
      { message: 'Product created successfully', product: newProduct },
      { status: 201 }
    );
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return res;
  } catch (error) {
    console.error('Error creating product:', error);
    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { cleanWhatsAppNumber } from '@/lib/whatsapp';
import { DEFAULT_SHOP_SETTINGS, getShopSettings } from '@/lib/catalog';
import { alertShopSettingsUpdated } from '@/lib/email';

export async function GET() {
  const settings = await getShopSettings();
  const res = NextResponse.json({ settings });
  res.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  return res;
}

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: 'Database is not configured. Settings cannot be saved without a database connection. Please set up DATABASE_URL in your .env file.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const {
      shopName,
      phone,
      whatsappNumber,
      address,
      landmark,
      openingHours,
      openHour,
      closeHour,
      googleMapsUrl,
      googleReviewUrl,
      logoUrl,
      aboutDescription,
      bannerText,
      todayMilkPrice,
      todayCurdPrice,
      shopLat,
      shopLng,
      freeDeliveryKm,
      perKmRate,
      minDeliveryCharge,
      maxDeliveryKm,
      repeatFreeZoneCharge,
      upiQrImageUrl,
      upiId,
      upiRecipientName,
    } = body;

    if (!shopName || !phone || !whatsappNumber) {
      return NextResponse.json(
        { error: 'Shop name, phone, and WhatsApp number are required.' },
        { status: 400 }
      );
    }

    const cleanedWhatsApp = cleanWhatsAppNumber(whatsappNumber || '');
    const numOrUndefined = (val: unknown) =>
      typeof val === 'number' && Number.isFinite(val) ? val : undefined;
    const intOrUndefined = (val: unknown) =>
      typeof val === 'number' && Number.isInteger(val) ? val : undefined;

    const payload = {
      shopName: String(shopName).trim() || DEFAULT_SHOP_SETTINGS.shopName,
      phone: String(phone).trim() || DEFAULT_SHOP_SETTINGS.phone,
      whatsappNumber: cleanedWhatsApp || DEFAULT_SHOP_SETTINGS.whatsappNumber,
      address: String(address || '').trim() || DEFAULT_SHOP_SETTINGS.address,
      landmark: String(landmark || '').trim() || DEFAULT_SHOP_SETTINGS.landmark,
      openingHours:
        String(openingHours || '').trim() || DEFAULT_SHOP_SETTINGS.openingHours,
      openHour: intOrUndefined(openHour) ?? DEFAULT_SHOP_SETTINGS.openHour,
      closeHour: intOrUndefined(closeHour) ?? DEFAULT_SHOP_SETTINGS.closeHour,
      googleMapsUrl:
        String(googleMapsUrl || '').trim() || DEFAULT_SHOP_SETTINGS.googleMapsUrl,
      googleReviewUrl:
        String(googleReviewUrl || '').trim() || DEFAULT_SHOP_SETTINGS.googleReviewUrl,
      logoUrl: String(logoUrl || '').trim() || DEFAULT_SHOP_SETTINGS.logoUrl,
      aboutDescription:
        String(aboutDescription || '').trim() ||
        DEFAULT_SHOP_SETTINGS.aboutDescription,
      bannerText:
        String(bannerText || '').trim() || DEFAULT_SHOP_SETTINGS.bannerText,
      todayMilkPrice:
        numOrUndefined(todayMilkPrice) ?? DEFAULT_SHOP_SETTINGS.todayMilkPrice,
      todayCurdPrice:
        numOrUndefined(todayCurdPrice) ?? DEFAULT_SHOP_SETTINGS.todayCurdPrice,
      shopLat: numOrUndefined(shopLat) ?? DEFAULT_SHOP_SETTINGS.shopLat,
      shopLng: numOrUndefined(shopLng) ?? DEFAULT_SHOP_SETTINGS.shopLng,
      freeDeliveryKm:
        numOrUndefined(freeDeliveryKm) ?? DEFAULT_SHOP_SETTINGS.freeDeliveryKm,
      perKmRate: numOrUndefined(perKmRate) ?? DEFAULT_SHOP_SETTINGS.perKmRate,
      minDeliveryCharge:
        numOrUndefined(minDeliveryCharge) ??
        DEFAULT_SHOP_SETTINGS.minDeliveryCharge,
      maxDeliveryKm:
        numOrUndefined(maxDeliveryKm) ?? DEFAULT_SHOP_SETTINGS.maxDeliveryKm,
      repeatFreeZoneCharge:
        numOrUndefined(repeatFreeZoneCharge) ??
        DEFAULT_SHOP_SETTINGS.repeatFreeZoneCharge,
      upiQrImageUrl:
        typeof upiQrImageUrl === 'string' && upiQrImageUrl.trim()
          ? upiQrImageUrl.trim()
          : DEFAULT_SHOP_SETTINGS.upiQrImageUrl || '/images/shop-upi-qr.jpg',
      upiId: typeof upiId === 'string' ? upiId.trim() : DEFAULT_SHOP_SETTINGS.upiId || '',
      upiRecipientName:
        typeof upiRecipientName === 'string' && upiRecipientName.trim()
          ? upiRecipientName.trim()
          : DEFAULT_SHOP_SETTINGS.upiRecipientName || 'Vani Milk Center',
    };

    const updated = await prisma.shopSettings.upsert({
      where: { id: 'default-settings' },
      update: payload,
      create: {
        id: 'default-settings',
        ...payload,
      },
    });

    revalidateTag('settings');
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath('/cart');
    revalidatePath('/contact');

    alertShopSettingsUpdated({
      changedFields: {
        'Shop Name': updated.shopName,
        Phone: updated.phone,
        'Today Milk Price': `₹${updated.todayMilkPrice}/L`,
        'Today Curd Price': `₹${updated.todayCurdPrice}/kg`,
        Address: updated.landmark || updated.address,
      },
      adminName: admin.name,
      adminEmail: admin.email,
    }).catch((e) => console.warn('Shop settings alert email failed:', e));

    const res = NextResponse.json({
      message: 'Shop settings updated successfully',
      settings: updated,
    });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json(
      { error: 'Failed to update shop settings. Please check your database connection.' },
      { status: 500 }
    );
  }
}

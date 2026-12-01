import { NextResponse } from 'next/server';
import { getShopSettings } from '@/lib/catalog';
import {
  estimateServerDelivery,
  SHOP_LAT_DEFAULT,
  SHOP_LNG_DEFAULT,
} from '@/lib/delivery';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`estimate:${ip}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again in a moment.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const latitude =
      typeof body.latitude === 'number' && Number.isFinite(body.latitude)
        ? body.latitude
        : null;
    const longitude =
      typeof body.longitude === 'number' && Number.isFinite(body.longitude)
        ? body.longitude
        : null;

    if (!address && (latitude === null || longitude === null)) {
      return NextResponse.json(
        {
          status: 'unavailable',
          distanceKm: null,
          deliveryCharge: null,
          isFirstOrder: true,
          isFreeDelivery: false,
          outOfRange: false,
          reasonKey: 'cart.deliveryTbd',
        },
        { status: 200 }
      );
    }

    const settings = await getShopSettings();
    const result = await estimateServerDelivery({
      shopLat: settings.shopLat ?? SHOP_LAT_DEFAULT,
      shopLng: settings.shopLng ?? SHOP_LNG_DEFAULT,
      customerLat: latitude,
      customerLng: longitude,
      customerAddress: address,
      customerPhone: phone,
      config: {
        freeDeliveryKm: settings.freeDeliveryKm ?? 1,
        perKmRate: settings.perKmRate ?? 8,
        minDeliveryCharge: settings.minDeliveryCharge ?? 10,
        maxDeliveryKm: settings.maxDeliveryKm ?? 10,
        repeatFreeZoneCharge: settings.repeatFreeZoneCharge ?? 0,
      },
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        status: 'unavailable',
        distanceKm: null,
        deliveryCharge: null,
        isFirstOrder: true,
        isFreeDelivery: false,
        outOfRange: false,
        reasonKey: 'cart.deliveryTbd',
      },
      { status: 200 }
    );
  }
}

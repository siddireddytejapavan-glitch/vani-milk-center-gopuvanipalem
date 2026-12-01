import { prisma, isDatabaseConfigured } from './db';

export const SHOP_LAT_DEFAULT = 16.4307;
export const SHOP_LNG_DEFAULT = 81.1167;

export interface DeliveryPricingConfig {
  freeDeliveryKm: number;
  perKmRate: number;
  minDeliveryCharge: number;
  maxDeliveryKm: number;
  repeatFreeZoneCharge: number;
}

export const DEFAULT_DELIVERY_CONFIG: DeliveryPricingConfig = {
  freeDeliveryKm: 1,
  perKmRate: 8,
  minDeliveryCharge: 10,
  maxDeliveryKm: 10,
  repeatFreeZoneCharge: 0,
};

export interface DeliveryEstimateResult {
  status: 'ok' | 'out_of_range' | 'unavailable';
  distanceKm: number | null;
  deliveryCharge: number | null;
  isFirstOrder: boolean;
  isFreeDelivery: boolean;
  outOfRange: boolean;
  reasonKey:
    | 'cart.freeFirstOrder'
    | 'cart.freeWithinZone'
    | 'cart.beyondMaxRange'
    | 'cart.deliveryTbd'
    | 'calculated';
}

export function roundUpToNext5(amount: number): number {
  if (amount <= 0) return 0;
  return Math.ceil(amount / 5) * 5;
}

export function computeDeliveryCharge(
  distanceKm: number,
  isFirstOrder: boolean,
  config: DeliveryPricingConfig = DEFAULT_DELIVERY_CONFIG
): {
  deliveryCharge: number | null;
  outOfRange: boolean;
  isFreeDelivery: boolean;
  reasonKey: DeliveryEstimateResult['reasonKey'];
} {
  const freeKm = Math.max(0, config.freeDeliveryKm ?? 1);
  const maxKm = Math.max(freeKm, config.maxDeliveryKm ?? 10);
  const perKm = Math.max(0, config.perKmRate ?? 8);
  const minCharge = Math.max(0, config.minDeliveryCharge ?? 10);
  const repeatFreeCharge = Math.max(0, config.repeatFreeZoneCharge ?? 0);

  if (distanceKm > maxKm) {
    return {
      deliveryCharge: null,
      outOfRange: true,
      isFreeDelivery: false,
      reasonKey: 'cart.beyondMaxRange',
    };
  }

  if (distanceKm <= freeKm) {
    if (isFirstOrder) {
      return {
        deliveryCharge: 0,
        outOfRange: false,
        isFreeDelivery: true,
        reasonKey: 'cart.freeFirstOrder',
      };
    }
    return {
      deliveryCharge: repeatFreeCharge,
      outOfRange: false,
      isFreeDelivery: repeatFreeCharge === 0,
      reasonKey: repeatFreeCharge === 0 ? 'cart.freeWithinZone' : 'calculated',
    };
  }

  const chargeableKm = distanceKm - freeKm;
  const raw = chargeableKm * perKm;
  const rounded = roundUpToNext5(raw);
  const charge = Math.max(minCharge, rounded);

  return {
    deliveryCharge: charge,
    outOfRange: false,
    isFreeDelivery: false,
    reasonKey: 'calculated',
  };
}

/**
 * Server-side Google Maps Distance Matrix API driving distance lookup.
 * Never expose GOOGLE_MAPS_API_KEY to the browser.
 */
export async function fetchGoogleDrivingDistanceKm(params: {
  shopLat: number;
  shopLng: number;
  customerLat?: number | null;
  customerLng?: number | null;
  customerAddress?: string | null;
}): Promise<number | null> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }

  const hasCoords =
    typeof params.customerLat === 'number' &&
    typeof params.customerLng === 'number' &&
    !isNaN(params.customerLat) &&
    !isNaN(params.customerLng);

  const destination = hasCoords
    ? `${params.customerLat},${params.customerLng}`
    : params.customerAddress?.trim();

  if (!destination) {
    return null;
  }

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/distancematrix/json');
    url.searchParams.set('origins', `${params.shopLat},${params.shopLng}`);
    url.searchParams.set('destinations', destination);
    url.searchParams.set('mode', 'driving');
    url.searchParams.set('units', 'metric');
    url.searchParams.set('region', 'in');
    url.searchParams.set('key', apiKey.trim());

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url.toString(), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) return null;

    const data = await response.json();
    const element = data?.rows?.[0]?.elements?.[0];
    if (data?.status !== 'OK' || element?.status !== 'OK' || !element?.distance?.value) {
      return null;
    }

    const meters = Number(element.distance.value);
    if (!Number.isFinite(meters) || meters < 0) return null;

    return Math.round((meters / 1000) * 10) / 10;
  } catch {
    return null;
  }
}

export async function isCustomerFirstOrder(customerPhone?: string | null): Promise<boolean> {
  const cleanPhone = (customerPhone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone.length < 10 || !isDatabaseConfigured()) {
    return true;
  }
  try {
    const count = await prisma.order.count({
      where: {
        customerPhone: { endsWith: cleanPhone },
        status: { not: 'Cancelled' },
      },
    });
    return count === 0;
  } catch {
    return true;
  }
}

export async function estimateServerDelivery(params: {
  shopLat: number;
  shopLng: number;
  customerLat?: number | null;
  customerLng?: number | null;
  customerAddress?: string | null;
  customerPhone?: string | null;
  config: DeliveryPricingConfig;
}): Promise<DeliveryEstimateResult> {
  const [distanceKm, firstOrder] = await Promise.all([
    fetchGoogleDrivingDistanceKm({
      shopLat: params.shopLat,
      shopLng: params.shopLng,
      customerLat: params.customerLat,
      customerLng: params.customerLng,
      customerAddress: params.customerAddress,
    }),
    isCustomerFirstOrder(params.customerPhone),
  ]);

  if (distanceKm === null) {
    return {
      status: 'unavailable',
      distanceKm: null,
      deliveryCharge: null,
      isFirstOrder: firstOrder,
      isFreeDelivery: false,
      outOfRange: false,
      reasonKey: 'cart.deliveryTbd',
    };
  }

  const calc = computeDeliveryCharge(distanceKm, firstOrder, params.config);
  return {
    status: calc.outOfRange ? 'out_of_range' : 'ok',
    distanceKm,
    deliveryCharge: calc.deliveryCharge,
    isFirstOrder: firstOrder,
    isFreeDelivery: calc.isFreeDelivery,
    outOfRange: calc.outOfRange,
    reasonKey: calc.reasonKey,
  };
}

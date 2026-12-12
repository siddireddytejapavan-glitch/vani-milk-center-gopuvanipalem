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
  estimatedMinutes: number | null;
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

interface RouteCacheEntry {
  distanceKm: number;
  estimatedMinutes: number | null;
  expiresAt: number;
}

const routeCache = new Map<string, RouteCacheEntry>();
const ROUTE_CACHE_TTL_MS = 15 * 60_000;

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
 * Server-side Google Maps Routes API v2 with Distance Matrix fallback and 15-min TTL cache.
 */
export async function fetchGoogleDrivingRoute(params: {
  shopLat: number;
  shopLng: number;
  customerLat?: number | null;
  customerLng?: number | null;
  customerAddress?: string | null;
}): Promise<{ distanceKm: number; estimatedMinutes: number | null } | null> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }

  const hasCoords =
    typeof params.customerLat === 'number' &&
    typeof params.customerLng === 'number' &&
    !isNaN(params.customerLat) &&
    !isNaN(params.customerLng);

  const destinationKey = hasCoords
    ? `${params.customerLat!.toFixed(5)},${params.customerLng!.toFixed(5)}`
    : (params.customerAddress || '').trim().toLowerCase();

  if (!destinationKey) return null;

  const cacheKey = `${params.shopLat.toFixed(5)},${params.shopLng.toFixed(5)}->${destinationKey}`;
  const cached = routeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      distanceKm: cached.distanceKm,
      estimatedMinutes: cached.estimatedMinutes,
    };
  }

  // 1. Try Google Maps Routes API v2
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const routesRes = await fetch(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey.trim(),
          'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
        },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: params.shopLat, longitude: params.shopLng },
            },
          },
          destination: hasCoords
            ? {
                location: {
                  latLng: {
                    latitude: params.customerLat,
                    longitude: params.customerLng,
                  },
                },
              }
            : { address: params.customerAddress!.trim() },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_UNAWARE',
          units: 'METRIC',
        }),
        cache: 'no-store',
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);

    if (routesRes.ok) {
      const data = await routesRes.json();
      const route = data?.routes?.[0];
      if (typeof route?.distanceMeters === 'number' && route.distanceMeters >= 0) {
        const distanceKm = Math.round((route.distanceMeters / 1000) * 10) / 10;
        const durationSec =
          typeof route.duration === 'string'
            ? parseInt(route.duration.replace('s', ''), 10)
            : null;
        const estimatedMinutes =
          durationSec && Number.isFinite(durationSec)
            ? Math.max(5, Math.ceil(durationSec / 60))
            : null;

        routeCache.set(cacheKey, {
          distanceKm,
          estimatedMinutes,
          expiresAt: Date.now() + ROUTE_CACHE_TTL_MS,
        });
        return { distanceKm, estimatedMinutes };
      }
    }
  } catch {
    // Fall through to Distance Matrix API
  }

  // 2. Fallback to Distance Matrix API
  try {
    const dest = hasCoords
      ? `${params.customerLat},${params.customerLng}`
      : params.customerAddress!.trim();
    const url = new URL('https://maps.googleapis.com/maps/api/distancematrix/json');
    url.searchParams.set('origins', `${params.shopLat},${params.shopLng}`);
    url.searchParams.set('destinations', dest);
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
    const distanceKm = Math.round((meters / 1000) * 10) / 10;
    const durationSec = element?.duration?.value ? Number(element.duration.value) : null;
    const estimatedMinutes =
      durationSec && Number.isFinite(durationSec)
        ? Math.max(5, Math.ceil(durationSec / 60))
        : null;

    routeCache.set(cacheKey, {
      distanceKm,
      estimatedMinutes,
      expiresAt: Date.now() + ROUTE_CACHE_TTL_MS,
    });
    return { distanceKm, estimatedMinutes };
  } catch {
    return null;
  }
}

export async function fetchGoogleDrivingDistanceKm(params: {
  shopLat: number;
  shopLng: number;
  customerLat?: number | null;
  customerLng?: number | null;
  customerAddress?: string | null;
}): Promise<number | null> {
  const res = await fetchGoogleDrivingRoute(params);
  return res ? res.distanceKm : null;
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
  const [route, firstOrder] = await Promise.all([
    fetchGoogleDrivingRoute({
      shopLat: params.shopLat,
      shopLng: params.shopLng,
      customerLat: params.customerLat,
      customerLng: params.customerLng,
      customerAddress: params.customerAddress,
    }),
    isCustomerFirstOrder(params.customerPhone),
  ]);

  if (!route) {
    return {
      status: 'unavailable',
      distanceKm: null,
      estimatedMinutes: null,
      deliveryCharge: null,
      isFirstOrder: firstOrder,
      isFreeDelivery: false,
      outOfRange: false,
      reasonKey: 'cart.deliveryTbd',
    };
  }

  // Check if admin configured custom active slab rules in delivery_fee_rules
  if (isDatabaseConfigured()) {
    try {
      const rules = await prisma.deliveryFeeRule.findMany({
        where: { isActive: true },
        orderBy: { minKm: 'asc' },
      });
      if (rules.length > 0) {
        const maxRuleKm = Math.max(...rules.map((r) => r.maxKm));
        if (route.distanceKm > Math.max(maxRuleKm, params.config.maxDeliveryKm ?? 10)) {
          return {
            status: 'out_of_range',
            distanceKm: route.distanceKm,
            estimatedMinutes: route.estimatedMinutes,
            deliveryCharge: null,
            isFirstOrder: firstOrder,
            isFreeDelivery: false,
            outOfRange: true,
            reasonKey: 'cart.beyondMaxRange',
          };
        }
        const matched = rules.find(
          (r) =>
            route.distanceKm >= r.minKm &&
            route.distanceKm <= r.maxKm &&
            (!r.isFirstOnly || firstOrder)
        );
        if (matched) {
          return {
            status: 'ok',
            distanceKm: route.distanceKm,
            estimatedMinutes: route.estimatedMinutes,
            deliveryCharge: matched.feeInr,
            isFirstOrder: firstOrder,
            isFreeDelivery: matched.feeInr === 0,
            outOfRange: false,
            reasonKey:
              matched.feeInr === 0
                ? firstOrder
                  ? 'cart.freeFirstOrder'
                  : 'cart.freeWithinZone'
                : 'calculated',
          };
        }
      }
    } catch {
      // Fallback to default formula
    }
  }

  const calc = computeDeliveryCharge(route.distanceKm, firstOrder, params.config);
  return {
    status: calc.outOfRange ? 'out_of_range' : 'ok',
    distanceKm: route.distanceKm,
    estimatedMinutes: route.estimatedMinutes,
    deliveryCharge: calc.deliveryCharge,
    isFirstOrder: firstOrder,
    isFreeDelivery: calc.isFreeDelivery,
    outOfRange: calc.outOfRange,
    reasonKey: calc.reasonKey,
  };
}

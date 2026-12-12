import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { prisma, isDatabaseConfigured } from './db';

export const DELIVERY_COOKIE_NAME = 'vani_delivery_token';

function getSecret(): string {
  return (
    process.env.JWT_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    'dev-only-local-secret-change-in-prod'
  );
}

export function hashInvitationToken(rawToken: string): string {
  return crypto
    .createHash('sha256')
    .update(rawToken.trim().toUpperCase())
    .digest('hex');
}

export function generateSecureInvitationToken(): string {
  const bytes = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `VMC-${bytes}`;
}

export interface DeliverySessionPayload {
  deliveryBoyId: string;
  sessionVersion: string;
}

export function signDeliveryCookie(payload: DeliverySessionPayload): string {
  return jwt.sign(payload, getSecret(), { expiresIn: '24h' });
}

export async function getAuthenticatedDeliveryBoy() {
  try {
    if (!isDatabaseConfigured()) return null;
    const cookieStore = await cookies();
    const raw = cookieStore.get(DELIVERY_COOKIE_NAME)?.value;
    if (!raw) return null;

    const payload = jwt.verify(raw, getSecret()) as DeliverySessionPayload;
    if (!payload?.deliveryBoyId) return null;

    const boy = await prisma.deliveryBoy.findUnique({
      where: { id: payload.deliveryBoyId },
      select: {
        id: true,
        employeeId: true,
        name: true,
        phone: true,
        tokenCode: true,
        tokenActive: true,
        isActive: true,
        isOnShift: true,
        passwordHash: true,
      },
    });

    if (!boy || !boy.isActive) {
      return null;
    }

    // If authenticated via legacy short token, ensure token is still active and matches
    if (
      payload.sessionVersion !== 'password' &&
      (!boy.tokenActive || !boy.tokenCode || boy.tokenCode !== payload.sessionVersion)
    ) {
      return null;
    }

    return boy;
  } catch {
    return null;
  }
}

export async function getScopedOrdersForBoy(deliveryBoyId: string) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  return prisma.order.findMany({
    where: {
      deliveryBoyId,
      status: { not: 'Cancelled' },
      OR: [
        {
          status: {
            in: [
              'Placed',
              'Confirmed',
              'Packed',
              'Accepted',
              'Picked up',
              'Out for delivery',
            ],
          },
        },
        { createdAt: { gte: startOfDay } },
      ],
    },
    select: {
      id: true,
      orderCode: true,
      customerName: true,
      customerPhone: true,
      address: true,
      landmark: true,
      distanceKm: true,
      customerLat: true,
      customerLng: true,
      shopLat: true,
      shopLng: true,
      status: true,
      placedAt: true,
      packedAt: true,
      outForDeliveryAt: true,
      deliveredAt: true,
      failureReason: true,
      notes: true,
      items: {
        select: {
          id: true,
          productName: true,
          packSize: true,
          quantity: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

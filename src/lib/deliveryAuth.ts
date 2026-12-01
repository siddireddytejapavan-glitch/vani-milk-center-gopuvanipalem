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

export interface DeliveryTokenPayload {
  deliveryBoyId: string;
  tokenCode: string;
}

export function signDeliveryCookie(payload: DeliveryTokenPayload): string {
  return jwt.sign(payload, getSecret(), { expiresIn: '24h' });
}

export async function getAuthenticatedDeliveryBoy() {
  try {
    if (!isDatabaseConfigured()) return null;
    const cookieStore = await cookies();
    const raw = cookieStore.get(DELIVERY_COOKIE_NAME)?.value;
    if (!raw) return null;

    const payload = jwt.verify(raw, getSecret()) as DeliveryTokenPayload;
    if (!payload?.deliveryBoyId || !payload?.tokenCode) return null;

    const boy = await prisma.deliveryBoy.findUnique({
      where: { id: payload.deliveryBoyId },
      select: {
        id: true,
        name: true,
        phone: true,
        tokenCode: true,
        tokenActive: true,
        isActive: true,
      },
    });

    // Immediately reject if token was deactivated, regenerated, or boy disabled
    if (
      !boy ||
      !boy.isActive ||
      !boy.tokenActive ||
      !boy.tokenCode ||
      boy.tokenCode !== payload.tokenCode
    ) {
      return null;
    }

    return boy;
  } catch {
    return null;
  }
}

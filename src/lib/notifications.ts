import { prisma, isDatabaseConfigured } from './db';

export async function createNotification(params: {
  targetRole: 'CUSTOMER' | 'DELIVERY_BOY' | 'ADMIN';
  targetId?: string | null;
  title: string;
  body: string;
  orderCode?: string | null;
}) {
  if (!isDatabaseConfigured()) return null;
  try {
    return await prisma.notification.create({
      data: {
        targetRole: params.targetRole,
        targetId: params.targetId || null,
        title: params.title,
        body: params.body,
        orderCode: params.orderCode || null,
      },
    });
  } catch {
    return null;
  }
}

export function isPushConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

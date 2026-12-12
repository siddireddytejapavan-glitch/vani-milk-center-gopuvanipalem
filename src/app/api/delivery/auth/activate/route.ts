import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import {
  DELIVERY_COOKIE_NAME,
  getScopedOrdersForBoy,
  hashInvitationToken,
  signDeliveryCookie,
} from '@/lib/deliveryAuth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`deliv-activate:${ip}`, 10, 15 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait 15 minutes.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: 'Database is currently unavailable.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const employeeId = String(body.employeeId || '').trim().toUpperCase();
    const invitationToken = String(body.invitationToken || '').trim().toUpperCase();
    const newPassword = String(body.newPassword || '').trim();

    if (!employeeId || !invitationToken || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Employee ID, invitation token, and password (min 6 chars) are required.' },
        { status: 400 }
      );
    }

    const boy = await prisma.deliveryBoy.findFirst({
      where: {
        employeeId: { equals: employeeId, mode: 'insensitive' },
        isActive: true,
      },
    });

    if (!boy) {
      return NextResponse.json(
        { error: 'Invalid Employee ID or invitation token.' },
        { status: 401 }
      );
    }

    const tokenHash = hashInvitationToken(invitationToken);
    const now = new Date();

    const tokenRecord = await prisma.deliveryBoyToken.findFirst({
      where: {
        deliveryBoyId: boy.id,
        tokenHash,
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    });

    if (!tokenRecord) {
      return NextResponse.json(
        { error: 'Invitation token is invalid, expired, or already used.' },
        { status: 401 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction(async (tx) => {
      await tx.deliveryBoyToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });
      await tx.deliveryBoy.update({
        where: { id: boy.id },
        data: { passwordHash, isOnShift: true },
      });
    });

    await recordAuditLog({
      actorRole: 'DELIVERY_BOY',
      action: 'DELIVERY_BOY_ACCOUNT_ACTIVATED',
      entityType: 'DeliveryBoy',
      entityId: boy.id,
      details: `Employee ${boy.employeeId} activated account via single-use invitation token.`,
    });

    const orders = await getScopedOrdersForBoy(boy.id);
    const cookieVal = signDeliveryCookie({
      deliveryBoyId: boy.id,
      sessionVersion: 'password',
    });

    const res = NextResponse.json({
      authenticated: true,
      deliveryBoy: {
        id: boy.id,
        employeeId: boy.employeeId,
        name: boy.name,
        isOnShift: true,
      },
      orders,
    });

    res.cookies.set({
      name: DELIVERY_COOKIE_NAME,
      value: cookieVal,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: 'Account activation failed.' },
      { status: 500 }
    );
  }
}

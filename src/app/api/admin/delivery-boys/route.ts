import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { generateDeliveryBoyToken } from '@/lib/orderCode';
import {
  generateSecureInvitationToken,
  hashInvitationToken,
} from '@/lib/deliveryAuth';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ deliveryBoys: [] });
  }

  try {
    const deliveryBoys = await prisma.deliveryBoy.findMany({
      select: {
        id: true,
        employeeId: true,
        name: true,
        phone: true,
        address: true,
        assignedArea: true,
        tokenCode: true,
        tokenActive: true,
        tokenCreatedAt: true,
        isActive: true,
        isOnShift: true,
        joinedAt: true,
        passwordHash: true,
        _count: { select: { orders: true } },
        tokens: {
          where: { usedAt: null, revokedAt: null },
          select: { id: true, expiresAt: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        locations: {
          orderBy: { recordedAt: 'desc' },
          take: 1,
          select: { lat: true, lng: true, accuracyM: true, recordedAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const sanitized = deliveryBoys.map((b) => ({
      id: b.id,
      employeeId: b.employeeId,
      name: b.name,
      phone: b.phone,
      address: b.address,
      assignedArea: b.assignedArea,
      tokenCode: b.tokenCode,
      tokenActive: b.tokenActive,
      tokenCreatedAt: b.tokenCreatedAt,
      isActive: b.isActive,
      isOnShift: b.isOnShift,
      isActivated: Boolean(b.passwordHash),
      joinedAt: b.joinedAt,
      _count: b._count,
      pendingInvite: b.tokens[0] || null,
      lastLocation: b.locations[0] || null,
    }));

    return NextResponse.json({ deliveryBoys: sanitized });
  } catch {
    return NextResponse.json({ deliveryBoys: [] });
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'Database is not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);
    const assignedArea = String(body.assignedArea || '').trim() || 'Gopuvanipalem';
    const address = String(body.address || '').trim() || null;

    if (!name) {
      return NextResponse.json({ error: 'Name is required.' }, { status: 400 });
    }
    if (phone.length < 10) {
      return NextResponse.json(
        { error: 'Valid 10-digit phone number is required.' },
        { status: 400 }
      );
    }

    const existingCount = await prisma.deliveryBoy.count();
    let employeeId = `EMP-${String(existingCount + 1).padStart(3, '0')}`;
    for (let i = 0; i < 15; i++) {
      const exists = await prisma.deliveryBoy.findUnique({
        where: { employeeId },
        select: { id: true },
      });
      if (!exists) break;
      employeeId = `EMP-${String(existingCount + 2 + i).padStart(3, '0')}`;
    }

    let tokenCode = generateDeliveryBoyToken();
    for (let i = 0; i < 10; i++) {
      const exists = await prisma.deliveryBoy.findUnique({
        where: { tokenCode },
        select: { id: true },
      });
      if (!exists) break;
      tokenCode = generateDeliveryBoyToken();
    }

    const rawInviteToken = generateSecureInvitationToken();
    const tokenHash = hashInvitationToken(rawInviteToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const boy = await prisma.$transaction(async (tx) => {
      const created = await tx.deliveryBoy.create({
        data: {
          employeeId,
          name,
          phone,
          address,
          assignedArea,
          tokenCode,
          tokenActive: true,
          tokenCreatedAt: new Date(),
          isActive: true,
        },
        include: { _count: { select: { orders: true } } },
      });

      await tx.deliveryBoyToken.create({
        data: {
          deliveryBoyId: created.id,
          tokenHash,
          expiresAt,
        },
      });

      return created;
    });

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'CREATE_DELIVERY_BOY',
      entityType: 'DeliveryBoy',
      entityId: boy.id,
      details: `Created ${boy.name} (${boy.employeeId}) with invitation token.`,
    });

    const { passwordHash: _omitted, ...safeBoy } = boy;
    return NextResponse.json(
      {
        deliveryBoy: {
          ...safeBoy,
          isActivated: Boolean(_omitted),
          pendingInvite: { expiresAt },
        },
        invitationToken: rawInviteToken,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('Unique constraint')) {
      return NextResponse.json(
        { error: 'A delivery boy with this phone number already exists.' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to add delivery boy.' },
      { status: 500 }
    );
  }
}

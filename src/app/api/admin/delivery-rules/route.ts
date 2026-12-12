import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ rules: [] });
  }
  try {
    const rules = await prisma.deliveryFeeRule.findMany({
      orderBy: { minKm: 'asc' },
    });
    return NextResponse.json({ rules });
  } catch {
    return NextResponse.json({ rules: [] });
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const minKm = Number(body.minKm);
    const maxKm = Number(body.maxKm);
    const feeInr = Number(body.feeInr);
    const isFirstOnly = Boolean(body.isFirstOnly);

    if (!name || !Number.isFinite(minKm) || !Number.isFinite(maxKm) || !Number.isFinite(feeInr) || minKm < 0 || maxKm <= minKm || feeInr < 0) {
      return NextResponse.json({ error: 'Invalid rule values.' }, { status: 400 });
    }

    const rule = await prisma.deliveryFeeRule.create({
      data: { name, minKm, maxKm, feeInr, isFirstOnly, isActive: true },
    });

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'CREATE_DELIVERY_RULE',
      entityType: 'DeliveryFeeRule',
      entityId: rule.id,
      details: `${name}: ${minKm}-${maxKm} km = ₹${feeInr}`,
    });

    return NextResponse.json({ rule }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create rule' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Rule ID required' }, { status: 400 });
    }
    await prisma.deliveryFeeRule.delete({ where: { id } });
    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'DELETE_DELIVERY_RULE',
      entityType: 'DeliveryFeeRule',
      entityId: id,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete rule' }, { status: 500 });
  }
}

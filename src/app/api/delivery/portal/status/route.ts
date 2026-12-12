import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedDeliveryBoy } from '@/lib/deliveryAuth';
import { createNotification } from '@/lib/notifications';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const FORWARD_FLOW = [
  'Placed',
  'Confirmed',
  'Packed',
  'Accepted',
  'Picked up',
  'Out for delivery',
  'Delivered',
] as const;

const TERMINAL_EXCEPTIONS = ['Rejected', 'Failed'] as const;

export async function PATCH(request: Request) {
  try {
    const boy = await getAuthenticatedDeliveryBoy();
    if (!boy) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const orderId = String(body.orderId || '').trim();
    const nextStatus = typeof body.status === 'string' ? body.status.trim() : null;
    const failureReason =
      typeof body.failureReason === 'string' ? body.failureReason.trim() : null;

    // Optional GPS coordinates + offline queue flush
    const deliveryLat =
      typeof body.deliveryLat === 'number' && Number.isFinite(body.deliveryLat)
        ? body.deliveryLat
        : null;
    const deliveryLng =
      typeof body.deliveryLng === 'number' && Number.isFinite(body.deliveryLng)
        ? body.deliveryLng
        : null;
    const accuracyM =
      typeof body.accuracyM === 'number' && Number.isFinite(body.accuracyM)
        ? body.accuracyM
        : null;
    const gpsQueue = Array.isArray(body.gpsQueue) ? body.gpsQueue : [];

    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, orderCode: true, status: true, deliveryBoyId: true },
    });

    if (!order || order.deliveryBoyId !== boy.id) {
      return NextResponse.json({ error: 'Order not assigned to you' }, { status: 403 });
    }

    const now = new Date();
    const updateData: Record<string, unknown> = {};

    if (nextStatus) {
      const isForward = FORWARD_FLOW.includes(
        nextStatus as (typeof FORWARD_FLOW)[number]
      );
      const isTerminalException = TERMINAL_EXCEPTIONS.includes(
        nextStatus as (typeof TERMINAL_EXCEPTIONS)[number]
      );

      if (!isForward && !isTerminalException) {
        return NextResponse.json({ error: 'Invalid status update' }, { status: 400 });
      }

      if (isTerminalException && !failureReason) {
        return NextResponse.json(
          { error: 'Please provide a reason when rejecting or marking failed delivery.' },
          { status: 400 }
        );
      }

      if (isForward) {
        const currentIdx = FORWARD_FLOW.indexOf(
          order.status as (typeof FORWARD_FLOW)[number]
        );
        const nextIdx = FORWARD_FLOW.indexOf(
          nextStatus as (typeof FORWARD_FLOW)[number]
        );
        if (currentIdx !== -1 && nextIdx <= currentIdx) {
          return NextResponse.json(
            { error: 'Status can only move forward.' },
            { status: 400 }
          );
        }
      }

      updateData.status = nextStatus;
      if (nextStatus === 'Packed') updateData.packedAt = now;
      if (nextStatus === 'Out for delivery') updateData.outForDeliveryAt = now;
      if (nextStatus === 'Delivered') {
        updateData.deliveredAt = now;
        // Stop sharing live location once delivery is completed
        updateData.deliveryLat = null;
        updateData.deliveryLng = null;
      }
      if (isTerminalException) {
        updateData.failureReason = failureReason;
        updateData.deliveryLat = null;
        updateData.deliveryLng = null;
      }
    }

    // Only update live location when order is active (not yet Delivered/Failed/Cancelled)
    const isCompleted =
      nextStatus === 'Delivered' ||
      nextStatus === 'Failed' ||
      nextStatus === 'Rejected' ||
      order.status === 'Delivered' ||
      order.status === 'Cancelled';

    if (!isCompleted && deliveryLat !== null && deliveryLng !== null) {
      updateData.deliveryLat = deliveryLat;
      updateData.deliveryLng = deliveryLng;
      updateData.deliveryUpdatedAt = now;
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      select: {
        id: true,
        orderCode: true,
        status: true,
        packedAt: true,
        outForDeliveryAt: true,
        deliveredAt: true,
        deliveryLat: true,
        deliveryLng: true,
        deliveryUpdatedAt: true,
        failureReason: true,
      },
    });

    // Persist GPS points (both live point and any offline-queued points)
    const pointsToStore: Array<{
      orderId: string;
      deliveryBoyId: string;
      lat: number;
      lng: number;
      accuracyM: number | null;
      recordedAt: Date;
    }> = [];

    if (!isCompleted && deliveryLat !== null && deliveryLng !== null) {
      pointsToStore.push({
        orderId,
        deliveryBoyId: boy.id,
        lat: deliveryLat,
        lng: deliveryLng,
        accuracyM,
        recordedAt: now,
      });
    }

    for (const pt of gpsQueue.slice(0, 25)) {
      if (
        pt &&
        typeof pt.lat === 'number' &&
        typeof pt.lng === 'number' &&
        Number.isFinite(pt.lat) &&
        Number.isFinite(pt.lng)
      ) {
        pointsToStore.push({
          orderId,
          deliveryBoyId: boy.id,
          lat: pt.lat,
          lng: pt.lng,
          accuracyM: typeof pt.accuracyM === 'number' ? pt.accuracyM : null,
          recordedAt: pt.recordedAt ? new Date(pt.recordedAt) : now,
        });
      }
    }

    if (pointsToStore.length > 0) {
      await prisma.deliveryLocation.createMany({ data: pointsToStore });
    }

    if (nextStatus) {
      await Promise.all([
        createNotification({
          targetRole: 'CUSTOMER',
          orderCode: updated.orderCode,
          title: `Order ${updated.orderCode}: ${nextStatus}`,
          body: `Delivery partner ${boy.name.split(' ')[0]} updated status to ${nextStatus}.`,
        }),
        createNotification({
          targetRole: 'ADMIN',
          orderCode: updated.orderCode,
          title: `Delivery Update (${updated.orderCode})`,
          body: `${boy.name} marked order ${updated.orderCode} as ${nextStatus}${
            failureReason ? `: ${failureReason}` : ''
          }.`,
        }),
      ]);

      await recordAuditLog({
        actorRole: 'DELIVERY_BOY',
        action: `DELIVERY_STATUS_${nextStatus.toUpperCase().replace(/\s+/g, '_')}`,
        entityType: 'Order',
        entityId: orderId,
        details: `${boy.name} (${boy.employeeId || boy.id}) -> ${nextStatus}`,
      });
    }

    return NextResponse.json({ order: updated });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update order status' },
      { status: 500 }
    );
  }
}

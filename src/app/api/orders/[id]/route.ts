import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const VALID_STATUSES = [
  'Placed',
  'Confirmed',
  'Packed',
  'Accepted',
  'Picked up',
  'Out for delivery',
  'Delivered',
  'Cancelled',
  'Failed',
];

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const { id } = await params;
    const existing = await prisma.order.findUnique({
      where: { id },
      select: {
        id: true,
        orderCode: true,
        subtotalAmount: true,
        deliveryCharge: true,
        totalAmount: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        deliveryBoyId: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const body = await request.json();
    const {
      status,
      customerName,
      customerPhone,
      address,
      notes,
      isFunctionOrder,
      deliveryBoyId,
      overrideDeliveryCharge,
      paymentStatus,
      paymentVerificationNotes,
      failureReason,
    } = body;

    const updateData: Record<string, unknown> = {};
    const now = new Date();

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { error: `Invalid status. Valid values: ${VALID_STATUSES.join(', ')}` },
          { status: 400 }
        );
      }
      updateData.status = status;
      if (status === 'Packed') updateData.packedAt = now;
      if (status === 'Out for delivery') updateData.outForDeliveryAt = now;
      if (status === 'Delivered') {
        updateData.deliveredAt = now;
        updateData.deliveryLat = null;
        updateData.deliveryLng = null;
      }
      if (status === 'Cancelled') updateData.cancelledAt = now;
    }

    if (typeof failureReason === 'string') {
      updateData.failureReason = failureReason.trim() || null;
    }
    if (
      paymentStatus === 'PENDING' ||
      paymentStatus === 'VERIFICATION_PENDING' ||
      paymentStatus === 'PAID' ||
      paymentStatus === 'FAILED' ||
      paymentStatus === 'REFUNDED'
    ) {
      updateData.paymentStatus = paymentStatus;
      if (paymentStatus === 'PAID' || paymentStatus === 'FAILED' || paymentStatus === 'REFUNDED') {
        updateData.paymentVerifiedBy = admin.name || admin.email;
        updateData.paymentVerifiedAt = now;
      }
    }
    if (typeof paymentVerificationNotes === 'string') {
      updateData.paymentVerificationNotes = paymentVerificationNotes.trim() || null;
    }
    if (typeof customerName === 'string' && customerName.trim()) {
      updateData.customerName = customerName.trim();
    }
    if (typeof customerPhone === 'string' && customerPhone.trim()) {
      updateData.customerPhone = customerPhone.replace(/\D/g, '').slice(-10);
    }
    if (typeof address === 'string' && address.trim()) {
      updateData.address = address.trim();
    }
    if (notes !== undefined) {
      updateData.notes = typeof notes === 'string' && notes.trim() ? notes.trim() : null;
    }
    if (isFunctionOrder !== undefined) {
      updateData.isFunctionOrder = Boolean(isFunctionOrder);
    }

    let newlyAssignedBoyId: string | null = null;
    if (deliveryBoyId !== undefined) {
      const nextBoyId =
        typeof deliveryBoyId === 'string' && deliveryBoyId.trim()
          ? deliveryBoyId.trim()
          : null;
      updateData.deliveryBoyId = nextBoyId;
      if (nextBoyId && nextBoyId !== existing.deliveryBoyId) {
        newlyAssignedBoyId = nextBoyId;
      }
    }

    if (overrideDeliveryCharge !== undefined && overrideDeliveryCharge !== null) {
      const chargeNum = Number(overrideDeliveryCharge);
      if (!Number.isFinite(chargeNum) || chargeNum < 0) {
        return NextResponse.json(
          { error: 'Delivery charge must be 0 or greater.' },
          { status: 400 }
        );
      }
      const itemsBase =
        existing.subtotalAmount > 0
          ? existing.subtotalAmount
          : Math.max(0, existing.totalAmount - existing.deliveryCharge);
      updateData.subtotalAmount = itemsBase;
      updateData.deliveryCharge = chargeNum;
      updateData.deliveryChargeOverridden = true;
      updateData.totalAmount = itemsBase + chargeNum;
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        items: true,
        deliveryBoy: {
          select: { id: true, name: true, phone: true, employeeId: true },
        },
      },
    });

    if (newlyAssignedBoyId) {
      await prisma.deliveryAssignment.create({
        data: {
          orderId: updated.id,
          deliveryBoyId: newlyAssignedBoyId,
          status: 'ASSIGNED',
        },
      });
      await createNotification({
        targetRole: 'DELIVERY_BOY',
        targetId: newlyAssignedBoyId,
        orderCode: updated.orderCode,
        title: `New Delivery Assigned: ${updated.orderCode}`,
        body: `Deliver to ${updated.customerName}, ${updated.address}.`,
      });
    }

    if (status && status !== existing.status) {
      await createNotification({
        targetRole: 'CUSTOMER',
        orderCode: updated.orderCode,
        title: `Order ${updated.orderCode}: ${status}`,
        body: `Your order status is now ${status}.`,
      });
    }

    if (paymentStatus && paymentStatus !== existing.paymentStatus) {
      const paymentUpdate: Record<string, unknown> = {
        status: paymentStatus,
        amountInr: updated.totalAmount,
      };
      if (paymentStatus === 'PAID' || paymentStatus === 'FAILED' || paymentStatus === 'REFUNDED') {
        paymentUpdate.verifiedBy = admin.name || admin.email;
        paymentUpdate.verifiedAt = now;
      }
      if (typeof paymentVerificationNotes === 'string') {
        paymentUpdate.verificationNotes = paymentVerificationNotes.trim() || null;
      }

      const existingPay = await prisma.payment.findFirst({
        where: { orderId: updated.id },
        orderBy: { createdAt: 'desc' },
      });
      if (existingPay) {
        await prisma.payment.update({
          where: { id: existingPay.id },
          data: paymentUpdate,
        });
      } else {
        await prisma.payment.create({
          data: {
            orderId: updated.id,
            method: updated.paymentMethod,
            amountInr: updated.totalAmount,
            status: paymentStatus,
            verifiedBy: (paymentUpdate.verifiedBy as string) || null,
            verifiedAt: (paymentUpdate.verifiedAt as Date) || null,
            verificationNotes: (paymentUpdate.verificationNotes as string) || null,
          },
        });
      }

      if (paymentStatus === 'PAID') {
        await createNotification({
          targetRole: 'CUSTOMER',
          orderCode: updated.orderCode,
          title: `Payment Verified: ${updated.orderCode}`,
          body: `Your payment of ₹${updated.totalAmount} has been verified and confirmed.`,
        });
      } else if (paymentStatus === 'FAILED') {
        await createNotification({
          targetRole: 'CUSTOMER',
          orderCode: updated.orderCode,
          title: `Payment Verification Issue: ${updated.orderCode}`,
          body:
            typeof paymentVerificationNotes === 'string' && paymentVerificationNotes.trim()
              ? `Payment could not be verified: ${paymentVerificationNotes.trim()}`
              : 'Your payment reference could not be verified. Please contact the shop.',
        });
      }
    }

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action:
        paymentStatus === 'PAID'
          ? 'VERIFY_PAYMENT'
          : paymentStatus === 'FAILED'
          ? 'REJECT_PAYMENT'
          : 'UPDATE_ORDER',
      entityType: 'Order',
      entityId: updated.id,
      details: `Order ${updated.orderCode} updated (${JSON.stringify({
        status,
        paymentStatus,
        paymentVerificationNotes,
        deliveryBoyId,
        overrideDeliveryCharge,
      })})`,
    });

    revalidatePath('/admin/orders');
    revalidatePath('/admin');
    revalidatePath(`/track/${updated.orderCode}`);

    const res = NextResponse.json({
      message: 'Order updated successfully',
      order: updated,
    });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    console.error('Error updating order:', error);
    return NextResponse.json(
      { error: 'Failed to update order' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        deliveryBoy: { select: { id: true, name: true, phone: true, employeeId: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch order details' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: 'Order already removed' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.orderItem.deleteMany({ where: { orderId: id } });
      await tx.order.delete({ where: { id } });
    });

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'DELETE_ORDER',
      entityType: 'Order',
      entityId: id,
    });

    revalidatePath('/admin/orders');
    revalidatePath('/admin');

    return NextResponse.json({ message: 'Order deleted successfully' });
  } catch {
    return NextResponse.json(
      { error: 'Failed to delete order' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import path from 'path';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getSupabaseServerAdmin } from '@/lib/supabase';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { createNotification } from '@/lib/notifications';
import { recordAuditLog } from '@/lib/audit';
import { logEvent } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`upi-confirm:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute before trying again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: 'Database is not configured.' },
        { status: 503 }
      );
    }

    const contentTypeHeader = request.headers.get('content-type') || '';
    let orderCodeRaw = '';
    let customerPhoneRaw = '';
    let upiRefRaw = '';
    let confirmedFlag = false;
    let screenshotFile: File | null = null;

    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await request.formData();
      orderCodeRaw = String(formData.get('orderCode') || '');
      customerPhoneRaw = String(formData.get('customerPhone') || '');
      upiRefRaw = String(
        formData.get('upiTransactionRef') || formData.get('utr') || ''
      );
      const confVal = String(formData.get('confirmed') || '');
      confirmedFlag = confVal === 'true' || confVal === 'on' || confVal === '1';
      const fileEntry = formData.get('screenshot');
      if (
        fileEntry &&
        typeof fileEntry !== 'string' &&
        typeof (fileEntry as File).arrayBuffer === 'function' &&
        (fileEntry as File).size > 0
      ) {
        screenshotFile = fileEntry as File;
      }
    } else {
      const body = await request.json();
      orderCodeRaw = String(body.orderCode || '');
      customerPhoneRaw = String(body.customerPhone || '');
      upiRefRaw = String(body.upiTransactionRef || body.utr || '');
      confirmedFlag = body.confirmed === true;
    }

    const orderCode = orderCodeRaw.trim();
    if (!orderCode || orderCode.length > 64) {
      return NextResponse.json(
        { error: 'Valid Order ID is required.' },
        { status: 400 }
      );
    }

    if (!confirmedFlag) {
      return NextResponse.json(
        { error: 'Please check the confirmation box confirming you completed the UPI payment.' },
        { status: 400 }
      );
    }

    const cleanUtr = upiRefRaw.trim().replace(/\s+/g, '');
    if (cleanUtr.length < 6 || cleanUtr.length > 40 || !/^[a-zA-Z0-9_-]+$/.test(cleanUtr)) {
      return NextResponse.json(
        { error: 'Please enter a valid UPI Transaction Reference / UTR number (6–40 letters or digits).' },
        { status: 400 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { orderCode: { equals: orderCode, mode: 'insensitive' } },
          { id: orderCode },
        ],
      },
      select: {
        id: true,
        orderCode: true,
        customerName: true,
        customerPhone: true,
        totalAmount: true,
        paymentMethod: true,
        paymentStatus: true,
        upiTransactionRef: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (customerPhoneRaw.trim()) {
      const submittedPhone = customerPhoneRaw.replace(/\D/g, '').slice(-10);
      if (submittedPhone && submittedPhone !== order.customerPhone.slice(-10)) {
        return NextResponse.json(
          { error: 'Phone number does not match this order.' },
          { status: 403 }
        );
      }
    }

    if (order.paymentMethod !== 'UPI') {
      return NextResponse.json(
        { error: 'This order is set to Cash on Delivery and does not require UPI confirmation.' },
        { status: 400 }
      );
    }

    if (order.paymentStatus === 'PAID') {
      return NextResponse.json(
        { error: 'Payment for this order has already been verified and marked Paid.' },
        { status: 409 }
      );
    }

    if (order.paymentStatus === 'VERIFICATION_PENDING' && order.upiTransactionRef) {
      return NextResponse.json(
        {
          error: `Payment confirmation (${order.upiTransactionRef}) was already submitted and is awaiting verification.`,
        },
        { status: 409 }
      );
    }

    let screenshotUrl: string | null = null;
    if (screenshotFile) {
      const validMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!validMimes.includes(screenshotFile.type)) {
        return NextResponse.json(
          { error: 'Invalid screenshot format. Please upload JPG, PNG, or WEBP.' },
          { status: 400 }
        );
      }
      if (screenshotFile.size > 4 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Screenshot file is too large. Maximum size is 4 MB.' },
          { status: 400 }
        );
      }

      const rawBytes = await screenshotFile.arrayBuffer();
      let buffer: Buffer = Buffer.from(rawBytes);
      let mime = screenshotFile.type;
      let ext = path.extname(screenshotFile.name || 'payment.jpg') || '.jpg';

      try {
        const sharpMod = await import('sharp');
        const sharpFn = sharpMod.default || sharpMod;
        buffer = await sharpFn(buffer)
          .rotate()
          .resize({ width: 1000, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
        mime = 'image/webp';
        ext = '.webp';
      } catch {
        // Use original buffer if sharp fails
      }

      const supabaseAdmin = getSupabaseServerAdmin();
      if (supabaseAdmin) {
        try {
          await supabaseAdmin.storage
            .createBucket('product-images', { public: true })
            .catch(() => {});
          const safeCode = order.orderCode.replace(/[^a-zA-Z0-9_-]/g, '');
          const storagePath = `payments/${safeCode}_${Date.now()}${ext}`;
          const { error: uploadErr } = await supabaseAdmin.storage
            .from('product-images')
            .upload(storagePath, buffer, {
              contentType: mime,
              cacheControl: '31536000',
              upsert: false,
            });
          if (!uploadErr) {
            const { data: pub } = supabaseAdmin.storage
              .from('product-images')
              .getPublicUrl(storagePath);
            if (pub?.publicUrl) {
              screenshotUrl = pub.publicUrl;
            }
          }
        } catch {
          // Fall back below if storage bucket fails
        }
      }

      if (!screenshotUrl && buffer.length <= 1_500_000) {
        screenshotUrl = `data:${mime};base64,${buffer.toString('base64')}`;
      }
    }

    const now = new Date();

    // Never auto-mark PAID — always enter VERIFICATION_PENDING for owner review
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'VERIFICATION_PENDING',
          upiTransactionRef: cleanUtr,
          paymentScreenshotUrl: screenshotUrl,
          paymentConfirmedAt: now,
          paymentVerificationNotes: null,
        },
        select: {
          id: true,
          orderCode: true,
          paymentMethod: true,
          paymentStatus: true,
          upiTransactionRef: true,
          paymentScreenshotUrl: true,
          paymentConfirmedAt: true,
          totalAmount: true,
        },
      });

      const existingPayment = await tx.payment.findFirst({
        where: { orderId: order.id },
        orderBy: { createdAt: 'desc' },
      });

      if (existingPayment) {
        await tx.payment.update({
          where: { id: existingPayment.id },
          data: {
            method: 'UPI',
            amountInr: order.totalAmount,
            status: 'VERIFICATION_PENDING',
            upiTransactionRef: cleanUtr,
            screenshotUrl,
            confirmedAt: now,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId: order.id,
            method: 'UPI',
            amountInr: order.totalAmount,
            status: 'VERIFICATION_PENDING',
            upiTransactionRef: cleanUtr,
            screenshotUrl,
            confirmedAt: now,
          },
        });
      }

      return ord;
    });

    await Promise.all([
      createNotification({
        targetRole: 'ADMIN',
        orderCode: order.orderCode,
        title: `UPI Payment Submitted: ${order.orderCode}`,
        body: `${order.customerName} submitted UTR ${cleanUtr} for ₹${order.totalAmount}. Verification required.`,
      }),
      createNotification({
        targetRole: 'CUSTOMER',
        orderCode: order.orderCode,
        title: `Payment Confirmation Received (${order.orderCode})`,
        body: `UTR ${cleanUtr} submitted. Our shop will verify and confirm your payment shortly.`,
      }),
      recordAuditLog({
        actorRole: 'SYSTEM',
        actorId: order.customerPhone,
        action: 'SUBMIT_UPI_CONFIRMATION',
        entityType: 'Order',
        entityId: order.id,
        details: `Order ${order.orderCode} UPI UTR submitted: ${cleanUtr}`,
      }),
    ]);

    revalidatePath('/admin/orders');
    revalidatePath(`/track/${order.orderCode}`);
    logEvent('info', 'payment.upi_confirmation_submitted', {
      orderCode: order.orderCode,
      hasScreenshot: Boolean(screenshotUrl),
    });

    return NextResponse.json({
      success: true,
      message: 'Payment confirmation submitted. Your payment will be verified by our shop.',
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Error submitting UPI confirmation:', error);
    return NextResponse.json(
      { error: 'Failed to submit payment confirmation. Please try again.' },
      { status: 500 }
    );
  }
}

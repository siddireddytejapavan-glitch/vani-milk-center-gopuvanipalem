import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import {
  generateOrderWhatsAppMessage,
  generateWhatsAppLink,
  cleanWhatsAppNumber,
} from '@/lib/whatsapp';
import { findFallbackVariant, getShopSettings } from '@/lib/catalog';
import {
  estimateServerDelivery,
  SHOP_LAT_DEFAULT,
  SHOP_LNG_DEFAULT,
} from '@/lib/delivery';
import { generateUniqueOrderCode } from '@/lib/orderCode';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { createNotification } from '@/lib/notifications';
import { recordAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`order-create:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a minute and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const {
      customerName,
      customerPhone,
      address,
      landmark,
      preferredTime,
      paymentMethod,
      notes,
      items,
      latitude,
      longitude,
      deliveryBoyId,
      overrideDeliveryCharge,
      customDistanceKm,
      idempotencyKey,
    } = body;

    if (!customerName || typeof customerName !== 'string' || !customerName.trim()) {
      return NextResponse.json({ error: 'Customer name is required.' }, { status: 400 });
    }

    const cleanPhone = String(customerPhone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit phone number.' },
        { status: 400 }
      );
    }

    if (!address || typeof address !== 'string' || !address.trim()) {
      return NextResponse.json(
        { error: 'Delivery address is required.' },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Order must contain at least one item.' }, { status: 400 });
    }

    const cleanIdempotencyKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim().slice(0, 100)
        : null;

    if (cleanIdempotencyKey && isDatabaseConfigured()) {
      try {
        const existingDup = await prisma.order.findUnique({
          where: { idempotencyKey: cleanIdempotencyKey },
          include: {
            items: true,
            deliveryBoy: { select: { id: true, name: true, phone: true } },
          },
        });
        if (existingDup) {
          const settings = await getShopSettings();
          const originHeader = request.headers.get('origin');
          const hostHeader = request.headers.get('host');
          const baseUrl =
            originHeader ||
            (hostHeader ? `https://${hostHeader}` : process.env.NEXT_PUBLIC_SITE_URL || '');
          const trackingUrl = baseUrl
            ? `${baseUrl.replace(/\/$/, '')}/track/${existingDup.orderCode}`
            : `/track/${existingDup.orderCode}`;
          const targetWhatsAppNumber = cleanWhatsAppNumber(
            settings.whatsappNumber || process.env.SHOP_WHATSAPP_NUMBER || '917995597719'
          );
          const whatsAppMessage = generateOrderWhatsAppMessage({
            orderCode: existingDup.orderCode,
            customerName: existingDup.customerName,
            customerPhone: existingDup.customerPhone,
            address: existingDup.address,
            items: existingDup.items.map((it) => ({
              productName: it.productName,
              packSize: it.packSize,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              totalPrice: it.totalPrice,
            })),
            subtotalAmount: existingDup.subtotalAmount,
            deliveryCharge: existingDup.deliveryCharge,
            distanceKm: existingDup.distanceKm,
            isFirstOrder: existingDup.isFirstOrder,
            totalAmount: existingDup.totalAmount,
            notes: `Payment: ${existingDup.paymentMethod}`,
            latitude: existingDup.customerLat,
            longitude: existingDup.customerLng,
            trackingUrl,
          });
          return NextResponse.json(
            {
              message: 'Order already created',
              duplicatePrevented: true,
              order: existingDup,
              orderCode: existingDup.orderCode,
              trackingUrl,
              whatsAppLink: generateWhatsAppLink(targetWhatsAppNumber, whatsAppMessage),
              whatsAppMessage,
              subtotal: existingDup.subtotalAmount,
              distanceKm: existingDup.distanceKm,
              estimatedMinutes: existingDup.estimatedMinutes,
              deliveryCharge: existingDup.deliveryCharge,
              deliveryStatus: existingDup.distanceKm === null ? 'unavailable' : 'ok',
              isFirstOrder: existingDup.isFirstOrder,
              grandTotal: existingDup.totalAmount,
              paymentMethod: existingDup.paymentMethod,
              paymentStatus: existingDup.paymentStatus,
              upiQrImageUrl: settings.upiQrImageUrl || '/images/shop-upi-qr.jpg',
              upiId: settings.upiId || '',
              upiRecipientName: settings.upiRecipientName || settings.shopName,
            },
            { status: 200 }
          );
        }
      } catch (dupErr) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('Idempotency check warning:', dupErr);
        }
      }
    }

    const admin = await getCurrentAdmin();

    // Server-side price and availability lookup
    const variantIds = items
      .map((i: { variantId?: string }) => i.variantId)
      .filter((id): id is string => typeof id === 'string');

    let dbVariants: Array<{
      id: string;
      productId: string;
      packSize: string;
      price: number;
      stockQuantity: number;
      isAvailable: boolean;
      product: { id: string; name: string; isActive: boolean };
    }> = [];

    if (isDatabaseConfigured() && variantIds.length > 0) {
      try {
        dbVariants = await prisma.productVariant.findMany({
          where: { id: { in: variantIds } },
          include: { product: true },
        });
      } catch (e) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('Variant lookup failed, checking fallback catalog:', e);
        }
      }
    }

    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    let subtotalAmount = 0;
    const verifiedOrderItems: Array<{
      variantId: string;
      productId: string;
      productName: string;
      packSize: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }> = [];

    for (const item of items) {
      let dbVariant = variantMap.get(item.variantId);
      if (!dbVariant && typeof item.variantId === 'string') {
        const fallback = findFallbackVariant(item.variantId);
        if (fallback) {
          dbVariant = {
            id: fallback.variant.id,
            productId: fallback.product.id,
            packSize: fallback.variant.packSize,
            price: fallback.variant.price,
            stockQuantity: fallback.variant.stockQuantity,
            isAvailable: fallback.variant.isAvailable,
            product: {
              id: fallback.product.id,
              name: fallback.product.name,
              isActive: fallback.product.isActive,
            },
          };
        }
      }

      if (!dbVariant) {
        return NextResponse.json(
          { error: 'One of the selected items is no longer available.' },
          { status: 400 }
        );
      }

      if (!dbVariant.isAvailable || !dbVariant.product.isActive || dbVariant.price <= 0) {
        return NextResponse.json(
          { error: `"${dbVariant.product.name} (${dbVariant.packSize})" cannot be ordered online right now.` },
          { status: 400 }
        );
      }

      const requestedQty = parseInt(String(item.quantity), 10);
      if (isNaN(requestedQty) || requestedQty <= 0 || requestedQty > 500) {
        return NextResponse.json(
          { error: `Invalid quantity for ${dbVariant.product.name}.` },
          { status: 400 }
        );
      }

      if (dbVariant.stockQuantity < requestedQty) {
        return NextResponse.json(
          { error: `"${dbVariant.product.name} (${dbVariant.packSize})" does not have enough stock.` },
          { status: 400 }
        );
      }

      const lineTotal = dbVariant.price * requestedQty;
      subtotalAmount += lineTotal;

      verifiedOrderItems.push({
        variantId: dbVariant.id,
        productId: dbVariant.productId,
        productName: dbVariant.product.name,
        packSize: dbVariant.packSize,
        quantity: requestedQty,
        unitPrice: dbVariant.price,
        totalPrice: lineTotal,
      });
    }

    const isFunctionOrder = Boolean(
      (typeof notes === 'string' &&
        /marriage|function|event|party|ceremony/i.test(notes)) ||
        verifiedOrderItems.some(
          (i) => /bucket|10\s*kg|20\s*kg/i.test(i.packSize) || i.quantity >= 5
        )
    );

    const settings = await getShopSettings();
    const shopLat = settings.shopLat ?? SHOP_LAT_DEFAULT;
    const shopLng = settings.shopLng ?? SHOP_LNG_DEFAULT;

    const numLat =
      typeof latitude === 'number' && Number.isFinite(latitude) ? latitude : null;
    const numLng =
      typeof longitude === 'number' && Number.isFinite(longitude) ? longitude : null;

    const estimate = await estimateServerDelivery({
      shopLat,
      shopLng,
      customerLat: numLat,
      customerLng: numLng,
      customerAddress: address.trim(),
      customerPhone: cleanPhone,
      config: {
        freeDeliveryKm: settings.freeDeliveryKm ?? 1,
        perKmRate: settings.perKmRate ?? 8,
        minDeliveryCharge: settings.minDeliveryCharge ?? 10,
        maxDeliveryKm: settings.maxDeliveryKm ?? 10,
        repeatFreeZoneCharge: settings.repeatFreeZoneCharge ?? 0,
      },
    });

    const finalDistanceKm: number | null =
      admin && typeof customDistanceKm === 'number' && Number.isFinite(customDistanceKm)
        ? customDistanceKm
        : estimate.distanceKm;

    let finalDeliveryCharge: number = estimate.deliveryCharge ?? 0;
    let deliveryChargeOverridden = false;

    if (
      admin &&
      typeof overrideDeliveryCharge === 'number' &&
      Number.isFinite(overrideDeliveryCharge) &&
      overrideDeliveryCharge >= 0
    ) {
      finalDeliveryCharge = overrideDeliveryCharge;
      deliveryChargeOverridden = true;
    }

    const validPaymentMethod = paymentMethod === 'UPI' ? 'UPI' : 'COD';
    const grandTotal = subtotalAmount + finalDeliveryCharge;
    const orderCode = await generateUniqueOrderCode();
    const now = new Date();

    let createdOrder: Record<string, unknown> | null = null;

    if (isDatabaseConfigured()) {
      try {
        createdOrder = await prisma.$transaction(async (tx) => {
          const customer = await tx.customer.upsert({
            where: { phone: cleanPhone },
            update: { name: customerName.trim() },
            create: { name: customerName.trim(), phone: cleanPhone },
          });

          const assignedBoyId =
            admin && typeof deliveryBoyId === 'string' && deliveryBoyId
              ? deliveryBoyId
              : null;

          const order = await tx.order.create({
            data: {
              orderCode,
              customerId: customer.id,
              customerName: customerName.trim(),
              customerPhone: cleanPhone,
              address: address.trim(),
              landmark: typeof landmark === 'string' && landmark.trim() ? landmark.trim() : null,
              preferredTime:
                typeof preferredTime === 'string' && preferredTime.trim()
                  ? preferredTime.trim()
                  : null,
              notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
              subtotalAmount,
              distanceKm: finalDistanceKm,
              estimatedMinutes: estimate.estimatedMinutes,
              deliveryCharge: finalDeliveryCharge,
              deliveryChargeOverridden,
              isFirstOrder: estimate.isFirstOrder,
              totalAmount: grandTotal,
              paymentMethod: validPaymentMethod,
              paymentStatus: 'PENDING',
              customerLat: numLat,
              customerLng: numLng,
              shopLat,
              shopLng,
              status: 'Placed',
              placedAt: now,
              isFunctionOrder,
              deliveryBoyId: assignedBoyId,
              idempotencyKey: cleanIdempotencyKey,
              items: {
                create: verifiedOrderItems.map((vi) => ({
                  productId: vi.productId.startsWith('prod-') ? null : vi.productId,
                  variantId: vi.variantId.startsWith('var-') ? null : vi.variantId,
                  productName: vi.productName,
                  packSize: vi.packSize,
                  quantity: vi.quantity,
                  unitPrice: vi.unitPrice,
                  totalPrice: vi.totalPrice,
                })),
              },
              payments: {
                create: {
                  method: validPaymentMethod,
                  amountInr: grandTotal,
                  status: 'PENDING',
                },
              },
            },
            include: {
              items: true,
              deliveryBoy: {
                select: { id: true, name: true, phone: true },
              },
            },
          });

          if (assignedBoyId) {
            await tx.deliveryAssignment.create({
              data: {
                orderId: order.id,
                deliveryBoyId: assignedBoyId,
                status: 'ASSIGNED',
              },
            });
          }

          for (const vi of verifiedOrderItems) {
            if (!vi.variantId.startsWith('var-')) {
              await tx.productVariant.updateMany({
                where: { id: vi.variantId, stockQuantity: { gte: vi.quantity } },
                data: { stockQuantity: { decrement: vi.quantity } },
              });
            }
          }

          return order;
        });

        await Promise.all([
          createNotification({
            targetRole: 'ADMIN',
            title: `New Order ${orderCode}`,
            body: `${customerName.trim()} placed an order for ₹${grandTotal} (${validPaymentMethod}).`,
            orderCode,
          }),
          createNotification({
            targetRole: 'CUSTOMER',
            orderCode,
            title: `Order ${orderCode} Placed`,
            body: 'Your fresh dairy order has been received by Vani Milk Center.',
          }),
        ]);

        if (admin) {
          await recordAuditLog({
            actorRole: 'ADMIN',
            actorId: admin.userId,
            action: 'CREATE_ORDER',
            entityType: 'Order',
            entityId: String(createdOrder.id || ''),
            details: `Created order ${orderCode} (₹${grandTotal})`,
          });
        }
      } catch (dbErr) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('Database write skipped during order creation:', dbErr);
        }
      }
    }

    if (!createdOrder) {
      createdOrder = {
        id: orderCode,
        orderCode,
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        address: address.trim(),
        landmark: landmark || null,
        preferredTime: preferredTime || null,
        paymentMethod: validPaymentMethod,
        notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
        subtotalAmount,
        distanceKm: finalDistanceKm,
        estimatedMinutes: estimate.estimatedMinutes,
        deliveryCharge: finalDeliveryCharge,
        isFirstOrder: estimate.isFirstOrder,
        totalAmount: grandTotal,
        status: 'Placed',
        placedAt: now.toISOString(),
        items: verifiedOrderItems,
      };
    }

    const originHeader = request.headers.get('origin');
    const hostHeader = request.headers.get('host');
    const baseUrl =
      originHeader ||
      (hostHeader ? `https://${hostHeader}` : process.env.NEXT_PUBLIC_SITE_URL || '');
    const trackingUrl = baseUrl
      ? `${baseUrl.replace(/\/$/, '')}/track/${orderCode}`
      : `/track/${orderCode}`;

    const targetWhatsAppNumber = cleanWhatsAppNumber(
      settings.whatsappNumber || process.env.SHOP_WHATSAPP_NUMBER || '917995597719'
    );

    const whatsAppMessage = generateOrderWhatsAppMessage({
      orderCode,
      customerName: customerName.trim(),
      customerPhone: cleanPhone,
      address: address.trim(),
      items: verifiedOrderItems,
      subtotalAmount,
      deliveryCharge:
        estimate.status === 'unavailable' && !deliveryChargeOverridden
          ? null
          : finalDeliveryCharge,
      distanceKm: finalDistanceKm,
      isFirstOrder: estimate.isFirstOrder,
      totalAmount: grandTotal,
      notes: [
        landmark ? `Landmark: ${landmark}` : '',
        preferredTime ? `Preferred time: ${preferredTime}` : '',
        `Payment: ${validPaymentMethod}`,
        typeof notes === 'string' ? notes.trim() : '',
      ]
        .filter(Boolean)
        .join(' | '),
      latitude: numLat,
      longitude: numLng,
      trackingUrl,
    });

    const whatsAppLink = generateWhatsAppLink(targetWhatsAppNumber, whatsAppMessage);

    return NextResponse.json(
      {
        message: 'Order created successfully',
        order: createdOrder,
        orderCode,
        trackingUrl,
        whatsAppLink,
        whatsAppMessage,
        subtotal: subtotalAmount,
        distanceKm: finalDistanceKm,
        estimatedMinutes: estimate.estimatedMinutes,
        deliveryCharge:
          estimate.status === 'unavailable' && !deliveryChargeOverridden
            ? null
            : finalDeliveryCharge,
        deliveryStatus: estimate.status,
        isFirstOrder: estimate.isFirstOrder,
        grandTotal,
        paymentMethod: validPaymentMethod,
        paymentStatus: 'PENDING',
        upiQrImageUrl: settings.upiQrImageUrl || '/images/shop-upi-qr.jpg',
        upiId: settings.upiId || '',
        upiRecipientName: settings.upiRecipientName || settings.shopName,
      },
      { status: 201 }
    );
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Order creation error:', error);
    }
    return NextResponse.json(
      { error: 'Failed to process order. Please try again.' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ orders: [] });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const paymentMethodFilter = searchParams.get('paymentMethod');
    const paymentStatusFilter = searchParams.get('paymentStatus');
    const isFunctionOnly = searchParams.get('function') === 'true';
    const search = searchParams.get('search');

    const whereClause: Record<string, unknown> = {};
    if (status && status !== 'all') {
      whereClause.status = status;
    }
    if (paymentMethodFilter && paymentMethodFilter !== 'all') {
      whereClause.paymentMethod = paymentMethodFilter;
    }
    if (paymentStatusFilter && paymentStatusFilter !== 'all') {
      whereClause.paymentStatus = paymentStatusFilter;
    }
    if (isFunctionOnly) {
      whereClause.isFunctionOrder = true;
    }
    if (search && search.trim()) {
      const q = search.trim();
      whereClause.OR = [
        { orderCode: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerPhone: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        { upiTransactionRef: { contains: q, mode: 'insensitive' } },
        { id: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [orders, allSummaryOrders] = await Promise.all([
      prisma.order.findMany({
        where: whereClause,
        include: {
          items: true,
          deliveryBoy: {
            select: { id: true, name: true, phone: true, employeeId: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.findMany({
        where: { status: { not: 'Cancelled' } },
        select: {
          paymentMethod: true,
          paymentStatus: true,
          totalAmount: true,
        },
      }),
    ]);

    const paymentSummary = allSummaryOrders.reduce(
      (acc, o) => {
        if (o.paymentStatus === 'PAID') {
          acc.confirmedPaidTotal += o.totalAmount;
          acc.confirmedPaidCount += 1;
        } else if (o.paymentStatus === 'VERIFICATION_PENDING') {
          acc.verificationPendingTotal += o.totalAmount;
          acc.verificationPendingCount += 1;
        } else if (o.paymentMethod === 'COD' && o.paymentStatus === 'PENDING') {
          acc.codPendingTotal += o.totalAmount;
          acc.codPendingCount += 1;
        } else if (o.paymentMethod === 'UPI' && o.paymentStatus === 'PENDING') {
          acc.upiPendingTotal += o.totalAmount;
          acc.upiPendingCount += 1;
        }
        return acc;
      },
      {
        confirmedPaidTotal: 0,
        confirmedPaidCount: 0,
        verificationPendingTotal: 0,
        verificationPendingCount: 0,
        codPendingTotal: 0,
        codPendingCount: 0,
        upiPendingTotal: 0,
        upiPendingCount: 0,
      }
    );

    return NextResponse.json({ orders, paymentSummary });
  } catch (error) {
    console.warn('Error fetching orders:', (error as Error)?.message || error);
    return NextResponse.json({ orders: [] });
  }
}

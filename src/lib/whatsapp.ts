export interface OrderItemFormat {
  productName: string;
  packSize: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export const SHOP_ORIGIN_ADDRESS =
  'Main Road, Gopuvanipalem, Andhra Pradesh 521002 (659J+CX2)';
export const SHOP_ORIGIN_QUERY =
  '659J%2BCX2+Vani+milk%2C+Gopuvanipalem%2C+Andhra+Pradesh+521002';

export interface OrderWhatsAppDetails {
  customerName: string;
  customerPhone: string;
  address: string;
  items: OrderItemFormat[];
  subtotalAmount: number;
  deliveryCharge: number | null;
  distanceKm: number | null;
  isFirstOrder?: boolean;
  totalAmount: number;
  notes?: string | null;
  orderCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  trackingUrl?: string | null;
}

export function cleanWhatsAppNumber(num: string): string {
  const digits = num.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateLiveLocationMapUrl(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat},${lng}`;
}

export function generateDeliveryRouteUrl(
  destinationAddress: string,
  lat?: number | null,
  lng?: number | null,
  shopLat?: number | null,
  shopLng?: number | null
): string {
  const origin =
    typeof shopLat === 'number' &&
    typeof shopLng === 'number' &&
    !isNaN(shopLat) &&
    !isNaN(shopLng)
      ? `${shopLat},${shopLng}`
      : SHOP_ORIGIN_QUERY;

  if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${lat},${lng}`;
  }
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${encodeURIComponent(
    destinationAddress || 'Gopuvanipalem'
  )}`;
}

export function generateOrderWhatsAppMessage(details: OrderWhatsAppDetails): string {
  let msg = `*New Order — Vani Milk Center*\n`;
  if (details.orderCode) {
    msg += `*Order ID:* ${details.orderCode}\n`;
  }
  msg += `*Name:* ${details.customerName}\n`;
  msg += `*Phone:* ${details.customerPhone}\n`;
  msg += `*Address:* ${details.address}\n`;

  if (typeof details.latitude === 'number' && typeof details.longitude === 'number') {
    msg += `📍 *Location Pin:* ${generateLiveLocationMapUrl(details.latitude, details.longitude)}\n`;
  }

  msg += `\n*Items:*\n`;
  details.items.forEach((item, index) => {
    msg += `${index + 1}. ${item.productName} (${item.packSize}) × ${item.quantity} = ${formatCurrencyINR(
      item.totalPrice
    )}\n`;
  });

  msg += `\n*Items Subtotal:* ${formatCurrencyINR(details.subtotalAmount)}\n`;

  if (details.distanceKm !== null) {
    msg += `*Distance:* ${details.distanceKm.toFixed(1)} km from shop\n`;
  }

  if (details.deliveryCharge === null) {
    msg += `*Delivery Charge:* To be confirmed on WhatsApp\n`;
  } else if (details.deliveryCharge === 0) {
    msg += `*Delivery Charge:* Free${details.isFirstOrder ? ' (first order)' : ''}\n`;
  } else {
    msg += `*Delivery Charge:* ${formatCurrencyINR(details.deliveryCharge)}\n`;
  }

  msg += `*Total:* ${formatCurrencyINR(details.totalAmount)}\n`;

  if (details.notes && details.notes.trim()) {
    msg += `*Notes:* ${details.notes.trim()}\n`;
  }

  if (details.trackingUrl) {
    msg += `\n*Track Order:* ${details.trackingUrl}\n`;
  }

  return msg;
}

export function generateCustomerOrderUpdateMessage(params: {
  orderCode: string;
  customerName: string;
  status: string;
  distanceKm?: number | null;
  deliveryCharge: number;
  totalAmount: number;
  trackingUrl: string;
  deliveryBoyName?: string | null;
  deliveryBoyPhone?: string | null;
}): string {
  let msg = `🥛 *Vani Milk Center, Gopuvanipalem*\n`;
  msg += `Hello ${params.customerName},\n`;
  msg += `Order *${params.orderCode}* status: *${params.status}*\n\n`;

  if (params.status === 'Out for delivery' && params.deliveryBoyName) {
    const firstName = params.deliveryBoyName.split(' ')[0];
    msg += `🛵 *Delivery Boy:* ${firstName}${
      params.deliveryBoyPhone ? ` (${params.deliveryBoyPhone})` : ''
    }\n`;
  }

  if (typeof params.distanceKm === 'number') {
    msg += `📍 *Distance:* ${params.distanceKm.toFixed(1)} km\n`;
  }
  msg += `🚚 *Delivery Charge:* ${
    params.deliveryCharge === 0 ? 'Free' : formatCurrencyINR(params.deliveryCharge)
  }\n`;
  msg += `💰 *Order Total:* ${formatCurrencyINR(params.totalAmount)}\n\n`;
  msg += `🔗 *Track your order live:*\n${params.trackingUrl}`;

  return msg;
}

export function generateWhatsAppLink(
  phoneNumber: string,
  messageText: string
): string {
  const cleanNumber = cleanWhatsAppNumber(phoneNumber);
  const encodedText = encodeURIComponent(messageText);
  return `https://wa.me/${cleanNumber}?text=${encodedText}`;
}

export function generateEnquiryWhatsAppLink(phoneNumber: string): string {
  const cleanNumber = cleanWhatsAppNumber(phoneNumber);
  const message = 'Hello Vani Milk Center, I would like to order fresh milk / curd.';
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

export function generateDeliveryBoyDispatchMessage(details: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  address: string;
  totalAmount: number;
  items: OrderItemFormat[];
  deliveryRouteUrl: string;
  liveLocationUrl?: string | null;
  notes?: string | null;
  deliveryPortalUrl?: string;
}): string {
  let msg = `🛵 *DELIVERY DISPATCH — VANI MILK CENTER*\n`;
  msg += `Order: ${details.orderId}\n`;
  msg += `Customer: ${details.customerName} (${details.customerPhone})\n`;
  msg += `Address: ${details.address}\n`;
  msg += `Route: ${details.deliveryRouteUrl}\n`;
  if (details.deliveryPortalUrl) {
    msg += `Portal: ${details.deliveryPortalUrl}\n`;
  }
  return msg;
}

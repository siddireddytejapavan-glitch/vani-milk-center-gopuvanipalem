'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Check,
  Phone,
  MessageCircle,
  RefreshCw,
  Loader2,
  AlertCircle,
  ArrowLeft,
  User,
  MapPin,
  Clock,
  Bell,
  Navigation,
} from 'lucide-react';
import Navbar from '@/components/customer/Navbar';
import Footer from '@/components/customer/Footer';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import UpiPaymentBox from '@/components/customer/UpiPaymentBox';
import { useLanguage } from '@/context/LanguageContext';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { formatINR } from '@/lib/utils';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';

interface TrackedOrder {
  orderCode: string;
  status: string;
  placedAt: string;
  packedAt: string | null;
  outForDeliveryAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  distanceKm: number | null;
  estimatedMinutes: number | null;
  deliveryCharge: number;
  isFirstOrder: boolean;
  subtotalAmount: number;
  totalAmount: number;
  paymentMethod?: string;
  paymentStatus?: string;
  upiTransactionRef?: string | null;
  paymentConfirmedAt?: string | null;
  paymentVerificationNotes?: string | null;
  upiQrImageUrl?: string;
  upiId?: string;
  upiRecipientName?: string;
  shopLat?: number | null;
  shopLng?: number | null;
  customerLat?: number | null;
  customerLng?: number | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  deliveryUpdatedAt?: string | null;
  items: Array<{
    id: string;
    productName: string;
    packSize: string;
    quantity: number;
    totalPrice: number;
  }>;
  deliveryBoy: {
    firstName: string;
    phone: string;
  } | null;
  notifications?: Array<{
    id: string;
    title: string;
    body: string;
    createdAt: string;
  }>;
}

function formatStepTime(ts: string | null): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function CustomerOrderTrackingPage() {
  const params = useParams();
  const orderId = decodeURIComponent((params?.id as string) || '');
  const { t } = useLanguage();
  const { settings } = useShopSettings();

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchOrder = useCallback(
    async (manual = false) => {
      if (!orderId) return;
      if (manual) setRefreshing(true);
      try {
        const res = await fetch(`/api/track/${encodeURIComponent(orderId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error('Order not found');
        }
        const data = await res.json();
        setOrder(data.order);
        setError('');
      } catch {
        setError(t('track.notFound'));
      } finally {
        setLoading(false);
        if (manual) setRefreshing(false);
      }
    },
    [orderId, t]
  );

  useEffect(() => {
    fetchOrder();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchOrder();
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [fetchOrder]);

  const cleanShopPhone = settings.phone.replace(/\s+/g, '');
  const shopWhatsAppUrl = generateEnquiryWhatsAppLink(settings.whatsappNumber);

  const statusRank: Record<string, number> = {
    Placed: 0,
    Confirmed: 1,
    Packed: 2,
    Assigned: 3,
    Accepted: 3,
    'Picked up': 4,
    'Out for delivery': 5,
    Delivered: 6,
  };
  const currentRank =
    order && order.status === 'Placed' && order.deliveryBoy
      ? 3
      : order
      ? statusRank[order.status] ?? 0
      : 0;

  const isActiveDelivery = Boolean(
    order &&
      (order.status === 'Accepted' ||
        order.status === 'Picked up' ||
        order.status === 'Out for delivery')
  );

  const steps = order
    ? [
        {
          key: 'Placed',
          label: t('track.statusPlaced'),
          time: order.placedAt,
          done: currentRank >= 0,
        },
        {
          key: 'Confirmed',
          label: 'Order Confirmed',
          time: currentRank >= 1 ? order.placedAt : null,
          done: currentRank >= 1,
        },
        {
          key: 'Packed',
          label: t('track.statusPacked'),
          time: order.packedAt,
          done: currentRank >= 2,
        },
        {
          key: 'Assigned',
          label: 'Delivery Partner Assigned',
          time: null,
          done: currentRank >= 3 || Boolean(order.deliveryBoy),
        },
        {
          key: 'Picked up',
          label: 'Picked Up From Shop',
          time: null,
          done: currentRank >= 4,
        },
        {
          key: 'Out for delivery',
          label: t('track.statusOut'),
          time: order.outForDeliveryAt,
          done: currentRank >= 5,
        },
        {
          key: 'Delivered',
          label: t('track.statusDelivered'),
          time: order.deliveredAt,
          done: currentRank >= 6,
        },
      ]
    : [];

  const liveMapEmbedUrl = (() => {
    if (!order) return null;
    if (isActiveDelivery && order.deliveryLat && order.deliveryLng) {
      return `https://maps.google.com/maps?q=${order.deliveryLat},${order.deliveryLng}&z=16&output=embed`;
    }
    if (order.shopLat && order.shopLng && order.customerLat && order.customerLng) {
      return `https://maps.google.com/maps?saddr=${order.shopLat},${order.shopLng}&daddr=${order.customerLat},${order.customerLng}&output=embed`;
    }
    if (order.customerLat && order.customerLng) {
      return `https://maps.google.com/maps?q=${order.customerLat},${order.customerLng}&z=15&output=embed`;
    }
    if (order.shopLat && order.shopLng) {
      return `https://maps.google.com/maps?q=${order.shopLat},${order.shopLng}&z=15&output=embed`;
    }
    return null;
  })();

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />

      <main className="flex-1 py-8 sm:py-12">
        <div className="max-w-xl mx-auto px-4 space-y-5">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#1E5FA8] mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-[#1F2933]/75">{t('common.loading')}</p>
            </div>
          ) : error || !order ? (
            <div className="bg-[#FFF8E7] rounded-3xl border border-amber-200 p-8 text-center space-y-4">
              <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" aria-hidden="true" />
              <h1 className="text-xl font-extrabold text-[#1F2933]">{t('track.notFound')}</h1>
              <p className="text-sm text-[#1F2933]/80">{t('track.notFoundDesc')}</p>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <a
                  href={`tel:${cleanShopPhone}`}
                  className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-[#1E5FA8] text-white font-bold text-sm"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>{t('track.callShop')}</span>
                </a>
                <Link
                  href="/"
                  className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-white border border-amber-300 text-[#1F2933] font-bold text-sm"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{t('common.backHome')}</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Order ID + Refresh */}
              <div className="bg-[#FFF8E7] rounded-3xl border border-amber-200 p-5 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-[#1E5FA8] uppercase">
                    {t('track.title')}
                  </span>
                  <h1 className="text-2xl font-extrabold text-[#1F2933] mt-0.5">
                    {order.orderCode}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => fetchOrder(true)}
                  disabled={refreshing}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-xs font-bold text-[#1E5FA8] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{t('track.refresh')}</span>
                </button>
              </div>

              {/* Cancelled / Failed Banner or 7-Step Bar */}
              {order.status === 'Cancelled' || order.status === 'Failed' ? (
                <div className="rounded-3xl bg-rose-50 border border-rose-200 p-6 text-center space-y-1">
                  <p className="text-lg font-extrabold text-rose-700">
                    {order.status === 'Failed' ? 'Delivery Attempt Failed' : t('track.statusCancelled')}
                  </p>
                  {order.cancelledAt && (
                    <p className="text-xs text-rose-600">
                      {formatStepTime(order.cancelledAt)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <span className="text-xs font-extrabold uppercase tracking-wide text-[#1E5FA8]">
                      Live Status: {order.status}
                    </span>
                    {order.estimatedMinutes && order.status !== 'Delivered' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E9F7EF] text-[#218048] text-xs font-bold">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('track.eta')}: ~{order.estimatedMinutes} min</span>
                      </span>
                    )}
                  </div>
                  <ol className="space-y-3.5">
                    {steps.map((step, idx) => (
                      <li key={step.key} className="flex items-start gap-3.5">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-bold text-xs ${
                            step.done
                              ? 'bg-[#2E9E5B] text-white'
                              : 'bg-slate-100 text-slate-400 border border-slate-200'
                          }`}
                        >
                          {step.done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
                        </div>
                        <div className="flex-1 flex items-center justify-between gap-2 pt-0.5">
                          <span
                            className={`text-sm font-bold ${
                              step.done ? 'text-[#1F2933]' : 'text-[#1F2933]/45'
                            }`}
                          >
                            {step.label}
                          </span>
                          {step.time && (
                            <span className="text-xs font-semibold text-[#1E5FA8]">
                              {formatStepTime(step.time)}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Delivery Boy Card (active delivery only) */}
              {isActiveDelivery && order.deliveryBoy && (
                <div className="bg-[#EAF2FB] rounded-3xl border border-sky-200 p-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-white text-[#1E5FA8] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#1E5FA8]">
                        {t('track.deliveryBoy')}
                      </p>
                      <p className="text-base font-extrabold text-[#1F2933]">
                        {order.deliveryBoy.firstName}
                      </p>
                    </div>
                  </div>

                  <a
                    href={`tel:${order.deliveryBoy.phone.replace(/\s+/g, '')}`}
                    className="min-h-[48px] inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1E5FA8] text-white font-bold text-sm"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>{t('track.callBoy')}</span>
                  </a>
                </div>
              )}

              {/* Live Delivery Map (active delivery GPS or shop->customer route) */}
              {liveMapEmbedUrl && order.status !== 'Cancelled' && (
                <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#1E5FA8]">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                      <span>{t('track.liveMapTitle')}</span>
                    </div>
                    {isActiveDelivery && order.deliveryLat && order.deliveryLng ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                        <Navigation className="w-3 h-3" aria-hidden="true" />
                        <span>Live GPS Active{order.deliveryUpdatedAt ? ` · ${formatStepTime(order.deliveryUpdatedAt)}` : ''}</span>
                      </span>
                    ) : order.status === 'Delivered' ? (
                      <span className="text-[11px] font-semibold text-slate-500">
                        Live location sharing stopped
                      </span>
                    ) : null}
                  </div>
                  <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[16/9] bg-slate-50">
                    <iframe
                      title={t('track.liveMapTitle')}
                      src={liveMapEmbedUrl}
                      className="w-full h-full border-0"
                      loading="lazy"
                    />
                  </div>
                </div>
              )}

              {/* Notification Updates */}
              {order.notifications && order.notifications.length > 0 && (
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#1E5FA8]">
                    <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Order Updates</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {order.notifications.slice(0, 5).map((note) => (
                      <div key={note.id} className="py-2 text-xs flex justify-between gap-3">
                        <div>
                          <p className="font-bold text-[#1F2933]">{note.title}</p>
                          <p className="text-[#1F2933]/70">{note.body}</p>
                        </div>
                        <span className="text-slate-400 shrink-0">{formatStepTime(note.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Distance, Delivery Charge & Total */}
              <div className="bg-[#FFF8E7] rounded-3xl border border-amber-200 p-5 space-y-2.5 text-sm">
                {order.distanceKm !== null && (
                  <div className="flex justify-between">
                    <span className="text-[#1F2933]/75">{t('track.distance')}</span>
                    <span className="font-bold text-[#1F2933]">
                      {order.distanceKm.toFixed(1)} km
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#1F2933]/75">{t('track.itemsTotal')}</span>
                  <span className="font-bold text-[#1F2933]">
                    {formatINR(
                      order.subtotalAmount > 0
                        ? order.subtotalAmount
                        : Math.max(0, order.totalAmount - order.deliveryCharge)
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#1F2933]/75">{t('track.deliveryFee')}</span>
                  <span className="font-bold text-[#2E9E5B]">
                    {order.deliveryCharge === 0
                      ? t('common.free')
                      : formatINR(order.deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-amber-200 font-extrabold text-base text-[#1E5FA8]">
                  <span>{t('track.grandTotal')}</span>
                  <span>{formatINR(order.totalAmount)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-amber-200 text-xs">
                  <span className="text-[#1F2933]/75">{t('cart.paymentMethod')}</span>
                  <span className="font-bold text-[#1F2933]">
                    {order.paymentMethod === 'UPI' ? 'UPI QR' : 'Cash on Delivery (COD)'} ·{' '}
                    <span
                      className={
                        order.paymentStatus === 'PAID'
                          ? 'text-[#2E9E5B]'
                          : order.paymentStatus === 'VERIFICATION_PENDING'
                          ? 'text-amber-700'
                          : order.paymentStatus === 'FAILED'
                          ? 'text-rose-600'
                          : 'text-[#1E5FA8]'
                      }
                    >
                      {order.paymentStatus === 'VERIFICATION_PENDING'
                        ? 'Verification Pending'
                        : order.paymentStatus || 'PENDING'}
                    </span>
                  </span>
                </div>
              </div>

              {order.paymentMethod === 'UPI' && (
                <UpiPaymentBox
                  qrImageUrl={order.upiQrImageUrl || settings.upiQrImageUrl || '/images/shop-upi-qr.jpg'}
                  recipientName={order.upiRecipientName || settings.upiRecipientName || settings.shopName}
                  upiId={order.upiId ?? settings.upiId ?? ''}
                  amount={order.totalAmount}
                  orderCode={order.orderCode}
                  paymentStatus={order.paymentStatus}
                  existingUtr={order.upiTransactionRef}
                  verificationNotes={order.paymentVerificationNotes}
                  headingText={t('cart.scanPayTitle')}
                  totalLabelText={t('cart.totalToPay')}
                  submitLabelText={t('cart.upiSubmitConfirmationBtn')}
                  onConfirmed={() => fetchOrder(true)}
                />
              )}

              {/* Ordered Items */}
              {order.items.length > 0 && (
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h2 className="font-extrabold text-sm text-[#1E5FA8]">
                    {t('track.itemsTitle')}
                  </h2>
                  <div className="divide-y divide-slate-100 text-sm">
                    {order.items.map((item) => (
                      <div key={item.id} className="py-2.5 flex justify-between gap-2">
                        <span>
                          <strong className="text-[#1F2933]">{item.productName}</strong>{' '}
                          <span className="text-[#1F2933]/70">
                            ({item.packSize}) × {item.quantity}
                          </span>
                        </span>
                        <span className="font-bold text-[#1F2933]">
                          {formatINR(item.totalPrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Shop Call & WhatsApp Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`tel:${cleanShopPhone}`}
                  className="min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>{t('track.callShop')}</span>
                </a>
                <a
                  href={shopWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-[#218048] hover:bg-[#1B6A3B] text-white font-bold text-sm"
                >
                  <MessageCircle className="w-4 h-4 fill-white" aria-hidden="true" />
                  <span>{t('track.whatsappShop')}</span>
                </a>
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

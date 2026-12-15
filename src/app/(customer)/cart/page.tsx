'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  MessageCircle,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Navigation,
  Truck,
  Phone,
  MapPin,
  Banknote,
  QrCode,
} from 'lucide-react';
import Navbar from '@/components/customer/Navbar';
import Footer from '@/components/customer/Footer';
import FloatingWhatsApp from '@/components/customer/FloatingWhatsApp';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import UpiPaymentBox from '@/components/customer/UpiPaymentBox';
import { useCart } from '@/context/CartContext';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatINR } from '@/lib/utils';

interface EstimateState {
  status: 'ok' | 'out_of_range' | 'unavailable';
  distanceKm: number | null;
  estimatedMinutes?: number | null;
  deliveryCharge: number | null;
  isFirstOrder: boolean;
  isFreeDelivery: boolean;
  outOfRange: boolean;
  reasonKey: string;
}

export default function CartCheckoutPage() {
  const { items, updateQuantity, removeItem, clearCart, totalAmount, totalItems } =
    useCart();
  const { settings } = useShopSettings();
  const { t } = useLanguage();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [preferredTime, setPreferredTime] = useState('Morning (6 AM - 8 AM)');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'UPI'>('COD');
  const [notes, setNotes] = useState('');

  const [isLocating, setIsLocating] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [pinInput, setPinInput] = useState('');
  const [locationMessage, setLocationMessage] = useState('');

  const [estimate, setEstimate] = useState<EstimateState | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const [completedOrder, setCompletedOrder] = useState<{
    orderCode: string;
    whatsAppLink: string;
    whatsAppMessage: string;
    subtotal: number;
    distanceKm: number | null;
    estimatedMinutes?: number | null;
    deliveryCharge: number | null;
    grandTotal: number;
    isFirstOrder: boolean;
    paymentMethod: 'COD' | 'UPI';
    paymentStatus: string;
    upiQrImageUrl: string;
    upiId: string;
    upiRecipientName: string;
    upiTransactionRef?: string | null;
    customerName: string;
    customerPhone: string;
    address: string;
    items: Array<{
      productName: string;
      packSize: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }>;
  } | null>(null);

  const runEstimate = useCallback(
    async (addr: string, coords: { lat: number; lng: number } | null, phone: string) => {
      if (!addr.trim() && !coords) {
        setEstimate(null);
        return;
      }
      setIsEstimating(true);
      try {
        const res = await fetch('/api/delivery/estimate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            address: addr.trim(),
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            phone: phone.replace(/\D/g, ''),
          }),
        });
        if (res.ok) {
          const data: EstimateState = await res.json();
          setEstimate(data);
        }
      } catch {
        // Keep graceful fallback
      } finally {
        setIsEstimating(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (address.trim().length >= 4 || gpsLocation) {
        runEstimate(address, gpsLocation, customerPhone);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [address, gpsLocation, customerPhone, runEstimate]);

  const handleUseMyLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setLocationMessage(t('cart.locationFailed'));
      return;
    }
    setIsLocating(true);
    setLocationMessage(t('cart.locating'));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setGpsLocation({ lat, lng });
        setPinInput(`${lat}, ${lng}`);
        setLocationMessage(t('cart.locationCaptured'));
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setLocationMessage(t('cart.locationFailed'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handlePinInputChange = (val: string) => {
    setPinInput(val);
    const match = val.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        setGpsLocation({ lat, lng });
      }
    } else if (!val.trim()) {
      setGpsLocation(null);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (items.length === 0) return;
    if (!customerName.trim()) {
      setErrorMessage(t('cart.errName'));
      return;
    }
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setErrorMessage(t('cart.errPhone'));
      return;
    }
    if (!address.trim()) {
      setErrorMessage(t('cart.errAddress'));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          customerName: customerName.trim(),
          customerPhone: cleanPhone,
          address: address.trim(),
          landmark: landmark.trim() || undefined,
          preferredTime: preferredTime || undefined,
          paymentMethod,
          notes: notes.trim() || undefined,
          latitude: gpsLocation?.lat,
          longitude: gpsLocation?.lng,
          items: items.map((i) => ({
            variantId: i.variantId,
            productId: i.productId,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to place order.');
      }

      const confirmedItemsSnapshot = items.map((i) => ({
        productName: i.productName,
        packSize: i.packSize,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.unitPrice * i.quantity,
      }));

      setCompletedOrder({
        orderCode: data.orderCode,
        whatsAppLink: data.whatsAppLink,
        whatsAppMessage: data.whatsAppMessage,
        subtotal: data.subtotal,
        distanceKm: data.distanceKm,
        estimatedMinutes: data.estimatedMinutes ?? null,
        deliveryCharge: data.deliveryCharge,
        grandTotal: data.grandTotal,
        isFirstOrder: data.isFirstOrder,
        paymentMethod: data.paymentMethod === 'UPI' ? 'UPI' : paymentMethod,
        paymentStatus: data.paymentStatus || 'PENDING',
        upiQrImageUrl:
          data.upiQrImageUrl || settings.upiQrImageUrl || '/images/shop-upi-qr.jpg',
        upiId: data.upiId ?? settings.upiId ?? '',
        upiRecipientName:
          data.upiRecipientName || settings.upiRecipientName || settings.shopName,
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        address: address.trim(),
        items:
          Array.isArray(data.order?.items) && data.order.items.length > 0
            ? data.order.items
            : confirmedItemsSnapshot,
      });

      clearCart();
      setIdempotencyKey(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
      if (paymentMethod === 'COD' && data.whatsAppLink) {
        window.open(data.whatsAppLink, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewDeliveryCharge =
    estimate?.status === 'ok' && typeof estimate.deliveryCharge === 'number'
      ? estimate.deliveryCharge
      : 0;
  const previewTotal = totalAmount + previewDeliveryCharge;

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <FloatingWhatsApp />

      <main className="flex-1 py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E5FA8] hover:underline mb-2"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{t('cart.continueShopping')}</span>
              </Link>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8]">
                {t('cart.title')}
              </h1>
            </div>

            {items.length > 0 && !completedOrder && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-bold text-rose-600 hover:underline self-start sm:self-auto cursor-pointer"
              >
                {t('cart.clear')}
              </button>
            )}
          </div>

          {completedOrder ? (
            <div className="bg-[#FFF8E7] rounded-3xl border border-amber-200 p-6 sm:p-8 max-w-2xl mx-auto space-y-5 text-center">
              <div className="w-16 h-16 rounded-full bg-[#E9F7EF] text-[#2E9E5B] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#1F2933]">
                  {completedOrder.paymentMethod === 'COD'
                    ? t('cart.orderReadyTitle')
                    : t('cart.scanPayTitle')}
                </h2>
                <p className="text-sm font-bold text-[#1E5FA8]">
                  {t('cart.orderRef')}: {completedOrder.orderCode}
                </p>
                <p className="text-xs sm:text-sm text-[#1F2933]/80 max-w-lg mx-auto">
                  {completedOrder.paymentMethod === 'COD'
                    ? t('cart.codConfirmedDesc')
                    : completedOrder.paymentStatus === 'VERIFICATION_PENDING'
                    ? t('cart.verificationPendingMsg')
                    : t('cart.upiConfirmedDesc')}
                </p>
              </div>

              {/* Order Summary Card */}
              <div className="bg-white rounded-2xl border border-amber-200 p-4 text-left text-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 text-xs">
                  <span>
                    <strong>Payment:</strong>{' '}
                    {completedOrder.paymentMethod === 'COD'
                      ? 'Cash on Delivery (COD)'
                      : 'UPI QR Code Payment'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold border ${
                      completedOrder.paymentStatus === 'PAID'
                        ? 'bg-[#E9F7EF] text-[#218048] border-[#2E9E5B]/30'
                        : completedOrder.paymentStatus === 'VERIFICATION_PENDING'
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {completedOrder.paymentStatus === 'VERIFICATION_PENDING'
                      ? 'Verification Pending'
                      : completedOrder.paymentStatus}
                  </span>
                </div>

                <div className="text-xs text-[#1F2933]/80">
                  <strong>Delivery Address:</strong> {completedOrder.customerName} ({completedOrder.customerPhone}) — {completedOrder.address}
                </div>

                {completedOrder.items.length > 0 && (
                  <div className="border-t border-slate-100 pt-2 space-y-1 text-xs">
                    {completedOrder.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span className="text-[#1F2933]">
                          {it.productName} ({it.packSize}) × {it.quantity}
                        </span>
                        <span className="font-bold text-[#1F2933]">
                          {formatINR(it.totalPrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-2 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#1F2933]/75">{t('cart.subtotal')}</span>
                    <span className="font-bold">{formatINR(completedOrder.subtotal)}</span>
                  </div>
                  {completedOrder.distanceKm !== null && (
                    <div className="flex justify-between">
                      <span className="text-[#1F2933]/75">{t('track.distance')}</span>
                      <span className="font-bold">
                        {completedOrder.distanceKm.toFixed(1)} km {t('cart.distanceFromShop')}
                        {completedOrder.estimatedMinutes ? ` (~${completedOrder.estimatedMinutes} min)` : ''}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#1F2933]/75">{t('cart.deliveryCharge')}</span>
                    <span className="font-bold text-[#2E9E5B]">
                      {completedOrder.deliveryCharge === null
                        ? t('cart.deliveryTbd')
                        : completedOrder.deliveryCharge === 0
                        ? completedOrder.isFirstOrder
                          ? t('cart.freeFirstOrder')
                          : t('common.free')
                        : formatINR(completedOrder.deliveryCharge)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100 font-extrabold text-base text-[#1E5FA8]">
                    <span>{t('cart.total')}</span>
                    <span>{formatINR(completedOrder.grandTotal)}</span>
                  </div>
                </div>
              </div>

              {/* UPI QR + UTR Payment Confirmation Form */}
              {completedOrder.paymentMethod === 'UPI' && (
                <UpiPaymentBox
                  qrImageUrl={completedOrder.upiQrImageUrl}
                  recipientName={completedOrder.upiRecipientName}
                  upiId={completedOrder.upiId}
                  amount={completedOrder.grandTotal}
                  orderCode={completedOrder.orderCode}
                  customerPhone={completedOrder.customerPhone}
                  paymentStatus={completedOrder.paymentStatus}
                  existingUtr={completedOrder.upiTransactionRef}
                  headingText={t('cart.scanPayTitle')}
                  totalLabelText={t('cart.totalToPay')}
                  submitLabelText={t('cart.upiSubmitConfirmationBtn')}
                  onConfirmed={(updated) => {
                    setCompletedOrder((prev) =>
                      prev
                        ? {
                            ...prev,
                            paymentStatus: updated.paymentStatus,
                            upiTransactionRef: updated.upiTransactionRef,
                          }
                        : null
                    );
                  }}
                />
              )}

              <div className="space-y-3">
                <a
                  href={completedOrder.whatsAppLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[52px] flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-base shadow"
                >
                  <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
                  <span>{t('cart.openWhatsappBtn')}</span>
                </a>

                <Link
                  href={`/track/${completedOrder.orderCode}`}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm"
                >
                  <Truck className="w-4 h-4" aria-hidden="true" />
                  <span>{t('cart.trackOrderBtn')}</span>
                </Link>

                <Link
                  href="/products"
                  className="inline-block text-sm font-bold text-[#1E5FA8] hover:underline pt-2"
                >
                  ← {t('cart.placeAnother')}
                </Link>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-[#FFF8E7]/60 rounded-3xl border border-amber-200 p-12 text-center max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 bg-[#EAF2FB] rounded-full flex items-center justify-center mx-auto text-[#1E5FA8]">
                <ShoppingBag className="w-8 h-8" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-extrabold text-[#1F2933]">{t('cart.empty')}</h2>
              <p className="text-sm text-[#1F2933]/75">{t('cart.emptyDesc')}</p>
              <Link
                href="/products"
                className="inline-flex min-h-[48px] items-center justify-center px-6 py-3 rounded-2xl bg-[#1E5FA8] text-white font-bold text-sm"
              >
                {t('cart.browseProducts')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Items & Totals */}
              <div className="lg:col-span-7 bg-[#FFF8E7]/60 rounded-3xl border border-amber-200/80 p-5 sm:p-7 space-y-5">
                <h2 className="font-extrabold text-[#1E5FA8] text-lg">
                  {t('cart.title')} ({totalItems})
                </h2>

                <div className="divide-y divide-amber-200/60">
                  {items.map((item) => (
                    <div key={item.variantId} className="py-4 first:pt-0 last:pb-0 flex items-center gap-3.5">
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0">
                        <Image
                          src={item.imageUrl || '/images/default-dairy.jpg'}
                          alt={item.productName}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-[#1F2933] text-sm truncate">
                          {item.productName}
                        </h3>
                        <p className="text-xs text-[#1E5FA8] font-semibold">
                          {item.packSize} · {formatINR(item.unitPrice)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center bg-white rounded-xl border border-slate-200 p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#1F2933] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-extrabold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#1F2933] cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="w-16 text-right font-extrabold text-sm text-[#1F2933]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Subtotal + Distance Delivery + Total */}
                <div className="bg-white rounded-2xl border border-amber-200 p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#1F2933]/75">{t('cart.subtotal')}</span>
                    <span className="font-bold text-[#1F2933]">{formatINR(totalAmount)}</span>
                  </div>

                  {isEstimating ? (
                    <div className="flex items-center gap-2 text-xs text-[#1E5FA8] font-semibold">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>{t('cart.calculatingDelivery')}</span>
                    </div>
                  ) : estimate ? (
                    <>
                      {estimate.distanceKm !== null && (
                        <div className="flex justify-between text-xs text-[#1F2933]/80">
                          <span>{t('track.distance')}</span>
                          <span className="font-bold">
                            {estimate.distanceKm.toFixed(1)} km {t('cart.distanceFromShop')}
                            {estimate.estimatedMinutes ? ` · ~${estimate.estimatedMinutes} min` : ''}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-between items-center">
                        <span className="text-[#1F2933]/75">{t('cart.deliveryCharge')}</span>
                        {estimate.outOfRange ? (
                          <a
                            href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 text-xs font-extrabold text-rose-700 underline"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t('cart.beyondMaxRange')}</span>
                          </a>
                        ) : estimate.status === 'unavailable' ||
                          estimate.deliveryCharge === null ? (
                          <span className="text-xs font-semibold text-[#1E5FA8]">
                            {t('cart.deliveryTbd')}
                          </span>
                        ) : estimate.deliveryCharge === 0 ? (
                          <span className="text-xs font-extrabold text-[#2E9E5B]">
                            {t(estimate.reasonKey)}
                          </span>
                        ) : (
                          <span className="font-bold text-[#1F2933]">
                            {formatINR(estimate.deliveryCharge)}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between items-center text-xs text-[#1F2933]/70">
                      <span>{t('cart.deliveryCharge')}</span>
                      <span>{t('cart.deliveryTbd')}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-2.5 border-t border-slate-100 font-extrabold text-lg text-[#1E5FA8]">
                    <span>{t('cart.total')}</span>
                    <span>{formatINR(previewTotal)}</span>
                  </div>
                </div>
              </div>

              {/* Delivery Details Form */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-5">
                <h2 className="font-extrabold text-[#1E5FA8] text-lg">
                  {t('cart.customerDetails')}
                </h2>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitOrder} className="space-y-4">
                  <div>
                    <label htmlFor="cart-name" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                      {t('cart.name')} *
                    </label>
                    <input
                      id="cart-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t('cart.namePlaceholder')}
                      className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                    />
                  </div>

                  <div>
                    <label htmlFor="cart-phone" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                      {t('cart.phone')} *
                    </label>
                    <input
                      id="cart-phone"
                      type="tel"
                      required
                      maxLength={10}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={t('cart.phonePlaceholder')}
                      className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <label htmlFor="cart-address" className="text-xs font-bold text-[#1F2933]">
                        {t('cart.address')} *
                      </label>
                      <button
                        type="button"
                        onClick={handleUseMyLocation}
                        disabled={isLocating}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF2FB] hover:bg-sky-100 text-[#1E5FA8] text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isLocating ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{t('cart.useMyLocation')}</span>
                      </button>
                    </div>

                    {locationMessage && (
                      <p className="text-xs font-semibold text-[#1E5FA8] mb-2">
                        {locationMessage}
                      </p>
                    )}

                    <textarea
                      id="cart-address"
                      rows={3}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t('cart.addressPlaceholder')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                    />
                  </div>

                  <div>
                    <label htmlFor="cart-pin" className="block text-xs font-bold text-[#1F2933]/80 mb-1.5">
                      {t('cart.dropPin')}
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#1E5FA8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                      <input
                        id="cart-pin"
                        type="text"
                        value={pinInput}
                        onChange={(e) => handlePinInputChange(e.target.value)}
                        placeholder="16.4307, 81.1167"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-[#1F2933]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cart-landmark" className="block text-xs font-bold text-[#1F2933]/80 mb-1.5">
                      {t('cart.landmark')}
                    </label>
                    <input
                      id="cart-landmark"
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder={t('cart.landmarkPlaceholder')}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933]"
                    />
                  </div>

                  <div>
                    <label htmlFor="cart-preferred-time" className="block text-xs font-bold text-[#1F2933]/80 mb-1.5">
                      {t('cart.preferredTime')}
                    </label>
                    <select
                      id="cart-preferred-time"
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#1F2933]"
                    >
                      <option value="Morning (6 AM - 8 AM)">Morning (6 AM - 8 AM)</option>
                      <option value="Afternoon (12 PM - 2 PM)">Afternoon (12 PM - 2 PM)</option>
                      <option value="Evening (5 PM - 7 PM)">Evening (5 PM - 7 PM)</option>
                      <option value="Immediate / ASAP">Immediate / ASAP</option>
                    </select>
                  </div>

                  {/* Payment Method Selection Cards */}
                  <div className="space-y-3">
                    <span className="block text-xs font-bold text-[#1F2933]/80">
                      {t('cart.paymentMethod')}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('COD')}
                        aria-pressed={paymentMethod === 'COD'}
                        className={`min-h-[68px] p-3.5 rounded-2xl border-2 text-left flex items-start gap-3 cursor-pointer transition-all ${
                          paymentMethod === 'COD'
                            ? 'bg-[#E9F7EF] border-[#2E9E5B] text-[#1F2933] shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-[#1F2933]/80 hover:border-slate-300'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            paymentMethod === 'COD'
                              ? 'bg-[#2E9E5B] text-white'
                              : 'bg-white border border-slate-200 text-slate-500'
                          }`}
                        >
                          <Banknote className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-extrabold text-[#1F2933]">
                            {t('cart.cod')}
                          </span>
                          <span className="block text-[11px] text-[#1F2933]/75 mt-0.5">
                            {t('cart.codDesc')}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('UPI')}
                        aria-pressed={paymentMethod === 'UPI'}
                        className={`min-h-[68px] p-3.5 rounded-2xl border-2 text-left flex items-start gap-3 cursor-pointer transition-all ${
                          paymentMethod === 'UPI'
                            ? 'bg-[#EAF2FB] border-[#1E5FA8] text-[#1F2933] shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-[#1F2933]/80 hover:border-slate-300'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            paymentMethod === 'UPI'
                              ? 'bg-[#1E5FA8] text-white'
                              : 'bg-white border border-slate-200 text-slate-500'
                          }`}
                        >
                          <QrCode className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-extrabold text-[#1F2933]">
                            {t('cart.upi')}
                          </span>
                          <span className="block text-[11px] text-[#1F2933]/75 mt-0.5">
                            {t('cart.upiDesc')}
                          </span>
                        </div>
                      </button>
                    </div>

                    {paymentMethod === 'COD' ? (
                      <div className="rounded-xl bg-[#E9F7EF]/60 border border-[#2E9E5B]/25 px-3.5 py-2.5 text-xs text-[#165c33] font-semibold">
                        {t('cart.codDesc')} — Pay {formatINR(previewTotal)} in cash or UPI at your doorstep.
                      </div>
                    ) : (
                      <UpiPaymentBox
                        qrImageUrl={settings.upiQrImageUrl || '/images/shop-upi-qr.jpg'}
                        recipientName={settings.upiRecipientName || settings.shopName}
                        upiId={settings.upiId || ''}
                        amount={previewTotal}
                        headingText={t('cart.scanPayTitle')}
                        totalLabelText={t('cart.totalToPay')}
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="cart-notes" className="block text-xs font-bold text-[#1F2933]/80 mb-1.5">
                      {t('cart.notes')}
                    </label>
                    <input
                      id="cart-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t('cart.notesPlaceholder')}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || items.length === 0}
                    className={`w-full min-h-[52px] flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl text-white font-bold text-base shadow transition-colors cursor-pointer disabled:opacity-50 ${
                      paymentMethod === 'UPI'
                        ? 'bg-[#1E5FA8] hover:bg-[#164A85]'
                        : 'bg-[#2E9E5B] hover:bg-[#237D47]'
                    }`}
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    ) : paymentMethod === 'UPI' ? (
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
                    )}
                    <span>
                      {paymentMethod === 'UPI'
                        ? t('cart.upiCompletedBtn')
                        : t('cart.placeCodOrderBtn')}
                    </span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

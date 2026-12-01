'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Phone,
  Navigation,
  CheckCircle2,
  LogOut,
  Loader2,
  KeyRound,
  Package,
  RefreshCw,
} from 'lucide-react';
import { useLanguage, type Language } from '@/context/LanguageContext';
import { generateDeliveryRouteUrl } from '@/lib/whatsapp';

interface ScopedDeliveryOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  address: string;
  customerLat: number | null;
  customerLng: number | null;
  shopLat: number | null;
  shopLng: number | null;
  status: string;
  notes: string | null;
  items: Array<{
    id: string;
    productName: string;
    packSize: string;
    quantity: number;
  }>;
}

const NEXT_STATUS: Record<string, string | null> = {
  Placed: 'Packed',
  Packed: 'Out for delivery',
  'Out for delivery': 'Delivered',
  Delivered: null,
};

export default function DeliveryPortalPage() {
  const { language, setLanguage, t } = useLanguage();
  const [tokenInput, setTokenInput] = useState('');
  const [deliveryBoy, setDeliveryBoy] = useState<{ id: string; name: string } | null>(
    null
  );
  const [orders, setOrders] = useState<ScopedDeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch('/api/delivery/portal', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setDeliveryBoy(data.deliveryBoy);
        setOrders(data.orders || []);
      } else {
        setDeliveryBoy(null);
      }
    } catch {
      setDeliveryBoy(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/delivery/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenCode: tokenInput.trim().toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(t('deliv.invalidToken'));
      }
      setDeliveryBoy(data.deliveryBoy);
      setOrders(data.orders || []);
      setTokenInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('deliv.invalidToken'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStatus = async (orderId: string, nextStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch('/api/delivery/portal/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: nextStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
        );
      } else if (res.status === 401) {
        setDeliveryBoy(null);
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/delivery/portal', { method: 'DELETE' });
    setDeliveryBoy(null);
    setOrders([]);
  };

  const languages: { code: Language; label: string }[] = [
    { code: 'te', label: 'తెలుగు' },
    { code: 'en', label: 'EN' },
    { code: 'hi', label: 'हिन्दी' },
  ];

  const statusButtonLabel = (next: string) => {
    if (next === 'Packed') return t('deliv.markPacked');
    if (next === 'Out for delivery') return t('deliv.markOut');
    return t('deliv.markDelivered');
  };

  const statusBadgeLabel = (status: string) => {
    if (status === 'Placed') return t('track.statusPlaced');
    if (status === 'Packed') return t('track.statusPacked');
    if (status === 'Out for delivery') return t('track.statusOut');
    if (status === 'Delivered') return t('track.statusDelivered');
    return status;
  };

  return (
    <div className="min-h-screen bg-[#FFF8E7] py-6 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Header with Language Switch */}
        <header className="bg-white rounded-3xl border border-amber-200 p-4 flex items-center justify-between gap-2 shadow-xs">
          <div>
            <h1 className="text-lg font-extrabold text-[#1E5FA8]">
              {t('deliv.title')}
            </h1>
            <p className="text-xs text-[#1F2933]/70">{t('brand.fullName')}</p>
          </div>

          <div className="flex items-center gap-1 bg-[#FFF8E7] p-1 rounded-xl border border-amber-200">
            {languages.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  language === lang.code
                    ? 'bg-[#1E5FA8] text-white'
                    : 'text-[#1F2933]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </header>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#1E5FA8] mx-auto" />
          </div>
        ) : !deliveryBoy ? (
          /* Token Entry Card */
          <div className="bg-white rounded-3xl border border-amber-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center">
              <KeyRound className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#1F2933]">
                {t('deliv.tokenLabel')}
              </h2>
              <p className="text-sm text-[#1F2933]/75 mt-1">{t('deliv.subtitle')}</p>
            </div>

            {error && (
              <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
                {error}
              </p>
            )}

            <form onSubmit={handleTokenSubmit} className="space-y-4">
              <input
                type="text"
                required
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                placeholder={t('deliv.tokenPlaceholder')}
                aria-label={t('deliv.tokenLabel')}
                className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-lg font-mono font-bold tracking-widest uppercase text-[#1F2933] text-center"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[52px] rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-base shadow cursor-pointer disabled:opacity-50"
              >
                {submitting ? t('common.loading') : t('deliv.enterBtn')}
              </button>
            </form>
          </div>
        ) : (
          /* Assigned Orders List */
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-amber-200 p-4 flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#1F2933]">
                {t('deliv.welcome')}, <span className="text-[#1E5FA8]">{deliveryBoy.name}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSession}
                  className="min-h-[40px] px-3 rounded-xl bg-[#EAF2FB] text-[#1E5FA8] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-100 text-[#1F2933] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('deliv.logout')}</span>
                </button>
              </div>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-amber-200 p-10 text-center space-y-2">
                <Package className="w-10 h-10 text-[#1E5FA8] mx-auto" aria-hidden="true" />
                <p className="font-bold text-[#1F2933]">{t('deliv.noOrders')}</p>
              </div>
            ) : (
              orders.map((order) => {
                const nextStatus = NEXT_STATUS[order.status] || null;
                const routeUrl = generateDeliveryRouteUrl(
                  order.address,
                  order.customerLat,
                  order.customerLng,
                  order.shopLat,
                  order.shopLng
                );

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-3xl border border-amber-200 p-5 shadow-xs space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <span className="font-mono font-extrabold text-base text-[#1E5FA8]">
                        {order.orderCode}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          order.status === 'Delivered'
                            ? 'bg-[#E9F7EF] text-[#237D47]'
                            : 'bg-[#EAF2FB] text-[#1E5FA8]'
                        }`}
                      >
                        {statusBadgeLabel(order.status)}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-sm">
                      <p className="font-extrabold text-[#1F2933]">{order.customerName}</p>
                      <p className="text-[#1F2933]/80">{order.address}</p>
                      {order.notes && (
                        <p className="text-xs text-[#1E5FA8] font-semibold">
                          {order.notes}
                        </p>
                      )}
                    </div>

                    <ul className="bg-[#FFF8E7] rounded-2xl p-3.5 space-y-1 text-sm">
                      {order.items.map((it) => (
                        <li key={it.id} className="font-semibold text-[#1F2933]">
                          • {it.productName} ({it.packSize}) × {it.quantity}
                        </li>
                      ))}
                    </ul>

                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={`tel:${order.customerPhone.replace(/\D/g, '')}`}
                        className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-2xl bg-[#1E5FA8] text-white font-bold text-sm"
                      >
                        <Phone className="w-4 h-4" aria-hidden="true" />
                        <span>{t('deliv.callCustomer')}</span>
                      </a>
                      <a
                        href={routeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-2xl bg-[#FFF8E7] border border-amber-300 text-[#1F2933] font-bold text-sm"
                      >
                        <Navigation className="w-4 h-4 text-[#1E5FA8]" aria-hidden="true" />
                        <span>{t('deliv.openMap')}</span>
                      </a>
                    </div>

                    {nextStatus && (
                      <button
                        type="button"
                        disabled={updatingOrderId === order.id}
                        onClick={() => handleAdvanceStatus(order.id, nextStatus)}
                        className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-base cursor-pointer disabled:opacity-50"
                      >
                        {updatingOrderId === order.id ? (
                          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                        )}
                        <span>{statusButtonLabel(nextStatus)}</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

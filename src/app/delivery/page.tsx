'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Phone,
  Navigation,
  CheckCircle2,
  LogOut,
  Loader2,
  KeyRound,
  Package,
  RefreshCw,
  ShieldCheck,
  MapPin,
  XCircle,
  WifiOff,
  UserCheck,
  ArrowLeft,
} from 'lucide-react';
import { useLanguage, type Language } from '@/context/LanguageContext';
import { generateDeliveryRouteUrl } from '@/lib/whatsapp';
import InstallAppButton from '@/components/customer/InstallAppButton';

interface ScopedDeliveryOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  address: string;
  landmark?: string | null;
  distanceKm?: number | null;
  customerLat: number | null;
  customerLng: number | null;
  shopLat: number | null;
  shopLng: number | null;
  status: string;
  failureReason?: string | null;
  notes: string | null;
  items: Array<{
    id: string;
    productName: string;
    packSize: string;
    quantity: number;
  }>;
}

interface QueuedGpsPoint {
  orderId: string;
  lat: number;
  lng: number;
  accuracyM?: number;
  recordedAt: string;
}

const GPS_QUEUE_STORAGE_KEY = 'vmc_delivery_gps_queue';

const NEXT_STATUS: Record<string, string | null> = {
  Placed: 'Accepted',
  Confirmed: 'Accepted',
  Packed: 'Accepted',
  Accepted: 'Picked up',
  'Picked up': 'Out for delivery',
  'Out for delivery': 'Delivered',
  Delivered: null,
  Rejected: null,
  Failed: null,
};

type AuthMode = 'token' | 'login' | 'activate';

export default function DeliveryPortalPage() {
  const { language, setLanguage, t } = useLanguage();
  const [authMode, setAuthMode] = useState<AuthMode>('token');
  const [tokenInput, setTokenInput] = useState('');
  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [inviteTokenInput, setInviteTokenInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');

  const [deliveryBoy, setDeliveryBoy] = useState<{
    id: string;
    employeeId?: string | null;
    name: string;
  } | null>(null);
  const [orders, setOrders] = useState<ScopedDeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [filterTab, setFilterTab] = useState<'active' | 'done'>('active');

  // Explicit GPS tracking state
  const [gpsConsent, setGpsConsent] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [isOnline, setIsOnline] = useState(true);
  const [queuedGpsCount, setQueuedGpsCount] = useState(0);
  const watchIdRef = useRef<number | null>(null);

  // Exception modal (Reject / Failed)
  const [exceptionTarget, setExceptionTarget] = useState<{
    orderId: string;
    orderCode: string;
    action: 'Rejected' | 'Failed';
  } | null>(null);
  const [failureReason, setFailureReason] = useState('');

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

  // Monitor network connectivity & flush offline GPS queue
  const flushGpsQueue = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.onLine) return;
    try {
      const raw = localStorage.getItem(GPS_QUEUE_STORAGE_KEY);
      if (!raw) return;
      const queue: QueuedGpsPoint[] = JSON.parse(raw);
      if (!Array.isArray(queue) || queue.length === 0) return;

      const byOrder = new Map<string, QueuedGpsPoint[]>();
      for (const pt of queue) {
        const list = byOrder.get(pt.orderId) || [];
        list.push(pt);
        byOrder.set(pt.orderId, list);
      }

      for (const [orderId, pts] of byOrder.entries()) {
        const latest = pts[pts.length - 1];
        await fetch('/api/delivery/portal/status', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId,
            deliveryLat: latest.lat,
            deliveryLng: latest.lng,
            accuracyM: latest.accuracyM,
            gpsQueue: pts,
          }),
        });
      }
      localStorage.removeItem(GPS_QUEUE_STORAGE_KEY);
      setQueuedGpsCount(0);
    } catch {
      // Keep queue intact until online
    }
  }, []);

  useEffect(() => {
    const updateOnline = () => {
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(online);
      if (online) flushGpsQueue();
    };
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, [flushGpsQueue]);

  // Active delivery GPS watcher (only when explicitly consented + active delivery exists)
  const activeOutOrder = orders.find((o) =>
    ['Accepted', 'Picked up', 'Out for delivery'].includes(o.status)
  );

  useEffect(() => {
    if (!gpsConsent || !activeOutOrder || typeof navigator === 'undefined' || !navigator.geolocation) {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setGpsStatus(
        gpsConsent && !activeOutOrder ? 'Tracking paused (no active delivery)' : ''
      );
      return;
    }

    setGpsStatus(`Sharing live GPS for ${activeOutOrder.orderCode}`);
    let lastSent = 0;

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastSent < 12000) return; // battery-efficient throttle
        lastSent = now;

        const pt: QueuedGpsPoint = {
          orderId: activeOutOrder.id,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
          recordedAt: new Date().toISOString(),
        };

        if (!navigator.onLine) {
          const existing: QueuedGpsPoint[] = JSON.parse(
            localStorage.getItem(GPS_QUEUE_STORAGE_KEY) || '[]'
          );
          existing.push(pt);
          localStorage.setItem(GPS_QUEUE_STORAGE_KEY, JSON.stringify(existing.slice(-50)));
          setQueuedGpsCount(existing.length);
          setGpsStatus(`Offline · ${existing.length} GPS point(s) queued`);
          return;
        }

        try {
          await fetch('/api/delivery/portal/status', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: activeOutOrder.id,
              deliveryLat: pt.lat,
              deliveryLng: pt.lng,
              accuracyM: pt.accuracyM,
            }),
          });
          setGpsStatus(
            `GPS active (±${pt.accuracyM ?? 0}m) · ${new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })}`
          );
        } catch {
          const existing: QueuedGpsPoint[] = JSON.parse(
            localStorage.getItem(GPS_QUEUE_STORAGE_KEY) || '[]'
          );
          existing.push(pt);
          localStorage.setItem(GPS_QUEUE_STORAGE_KEY, JSON.stringify(existing.slice(-50)));
          setQueuedGpsCount(existing.length);
        }
      },
      () => {
        setGpsStatus('Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [gpsConsent, activeOutOrder]);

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
      if (!res.ok) throw new Error(data.error || t('deliv.invalidToken'));
      setDeliveryBoy(data.deliveryBoy);
      setOrders(data.orders || []);
      setTokenInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('deliv.invalidToken'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/delivery/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: employeeIdInput.trim().toUpperCase(),
          password: passwordInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid credentials');
      setDeliveryBoy(data.deliveryBoy);
      setOrders(data.orders || []);
      setPasswordInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/delivery/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: employeeIdInput.trim().toUpperCase(),
          invitationToken: inviteTokenInput.trim().toUpperCase(),
          newPassword: newPasswordInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Activation failed');
      setDeliveryBoy(data.deliveryBoy);
      setOrders(data.orders || []);
      setInviteTokenInput('');
      setNewPasswordInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Activation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStatus = async (
    orderId: string,
    nextStatus: string,
    reason?: string
  ) => {
    setUpdatingOrderId(orderId);
    setError('');
    try {
      const res = await fetch('/api/delivery/portal/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          status: nextStatus,
          failureReason: reason || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? { ...o, status: nextStatus, failureReason: reason || o.failureReason }
              : o
          )
        );
        setExceptionTarget(null);
        setFailureReason('');
      } else if (res.status === 401) {
        setDeliveryBoy(null);
      } else {
        setError(data.error || 'Failed to update status');
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleLogout = async () => {
    setGpsConsent(false);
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
    if (next === 'Accepted') return 'Accept Delivery';
    if (next === 'Picked up') return 'Mark Picked Up';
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

  const filteredOrders = orders.filter((o) => {
    const isCompleted = ['Delivered', 'Rejected', 'Failed'].includes(o.status);
    return filterTab === 'done' ? isCompleted : !isCompleted;
  });

  return (
    <div className="min-h-screen bg-[#FFF8E7] py-6 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        <header className="bg-white rounded-3xl border border-amber-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-100">
            <InstallAppButton
              app="delivery"
              label="Install Delivery App"
              showOnMobile
              variant="green"
            />
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1E5FA8] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Customer App</span>
            </Link>
          </div>
        </header>

        {!isOnline && (
          <div className="rounded-2xl bg-amber-100 border border-amber-300 px-4 py-2.5 flex items-center gap-2 text-xs font-bold text-amber-900">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Offline mode — GPS points queued locally ({queuedGpsCount}) and will sync on reconnect.
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#1E5FA8] mx-auto" />
          </div>
        ) : !deliveryBoy ? (
          <div className="bg-white rounded-3xl border border-amber-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="grid grid-cols-3 gap-1.5 bg-[#FFF8E7] p-1 rounded-2xl border border-amber-200">
              <button
                type="button"
                onClick={() => { setAuthMode('token'); setError(''); }}
                className={`py-2 px-2 rounded-xl text-xs font-bold cursor-pointer ${
                  authMode === 'token' ? 'bg-[#1E5FA8] text-white' : 'text-[#1F2933]'
                }`}
              >
                Quick Token
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setError(''); }}
                className={`py-2 px-2 rounded-xl text-xs font-bold cursor-pointer ${
                  authMode === 'login' ? 'bg-[#1E5FA8] text-white' : 'text-[#1F2933]'
                }`}
              >
                Employee Login
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('activate'); setError(''); }}
                className={`py-2 px-2 rounded-xl text-xs font-bold cursor-pointer ${
                  authMode === 'activate' ? 'bg-[#1E5FA8] text-white' : 'text-[#1F2933]'
                }`}
              >
                Activate ID
              </button>
            </div>

            {error && (
              <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
                {error}
              </p>
            )}

            {authMode === 'token' && (
              <form onSubmit={handleTokenSubmit} className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#1F2933]">
                      {t('deliv.tokenLabel')}
                    </h2>
                    <p className="text-xs text-[#1F2933]/75">{t('deliv.subtitle')}</p>
                  </div>
                </div>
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
            )}

            {authMode === 'login' && (
              <form onSubmit={handleEmployeeLogin} className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#1F2933]">
                      Employee Sign In
                    </h2>
                    <p className="text-xs text-[#1F2933]/75">
                      Use your Employee ID (e.g. EMP-001) and password.
                    </p>
                  </div>
                </div>
                <div>
                  <label htmlFor="deliv-emp-id" className="block text-xs font-bold text-[#1F2933] mb-1">
                    Employee ID
                  </label>
                  <input
                    id="deliv-emp-id"
                    type="text"
                    required
                    value={employeeIdInput}
                    onChange={(e) => setEmployeeIdInput(e.target.value.toUpperCase())}
                    placeholder="EMP-001"
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold uppercase text-[#1F2933]"
                  />
                </div>
                <div>
                  <label htmlFor="deliv-emp-pass" className="block text-xs font-bold text-[#1F2933] mb-1">
                    Password
                  </label>
                  <input
                    id="deliv-emp-pass"
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[52px] rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-base shadow cursor-pointer disabled:opacity-50"
                >
                  {submitting ? t('common.loading') : 'Sign In'}
                </button>
              </form>
            )}

            {authMode === 'activate' && (
              <form onSubmit={handleActivateAccount} className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#E9F7EF] text-[#2E9E5B] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#1F2933]">
                      Activate Delivery Account
                    </h2>
                    <p className="text-xs text-[#1F2933]/75">
                      Enter the single-use invite token from the shop owner and set your password.
                    </p>
                  </div>
                </div>
                <div>
                  <label htmlFor="act-emp-id" className="block text-xs font-bold text-[#1F2933] mb-1">
                    Employee ID
                  </label>
                  <input
                    id="act-emp-id"
                    type="text"
                    required
                    value={employeeIdInput}
                    onChange={(e) => setEmployeeIdInput(e.target.value.toUpperCase())}
                    placeholder="EMP-001"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold uppercase text-[#1F2933]"
                  />
                </div>
                <div>
                  <label htmlFor="act-token" className="block text-xs font-bold text-[#1F2933] mb-1">
                    Single-Use Invitation Token
                  </label>
                  <input
                    id="act-token"
                    type="text"
                    required
                    value={inviteTokenInput}
                    onChange={(e) => setInviteTokenInput(e.target.value.toUpperCase())}
                    placeholder="VMC-XXXX-XXXX"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold uppercase text-[#1F2933]"
                  />
                </div>
                <div>
                  <label htmlFor="act-pass" className="block text-xs font-bold text-[#1F2933] mb-1">
                    Create Password (min 6 chars)
                  </label>
                  <input
                    id="act-pass"
                    type="password"
                    required
                    minLength={6}
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="Choose a strong password"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[52px] rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-base shadow cursor-pointer disabled:opacity-50"
                >
                  {submitting ? t('common.loading') : 'Activate & Sign In'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-amber-200 p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-[#1F2933]">
                  {t('deliv.welcome')}, <span className="text-[#1E5FA8]">{deliveryBoy.name}</span>
                </p>
                {deliveryBoy.employeeId && (
                  <p className="text-[11px] font-mono text-[#1F2933]/65">
                    {deliveryBoy.employeeId}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSession}
                  aria-label="Refresh orders"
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

            {/* Explicit GPS Consent Banner */}
            <div className="bg-white rounded-2xl border border-sky-200 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#1E5FA8] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-extrabold text-[#1F2933]">
                    Share Live Delivery GPS
                  </p>
                  <p className="text-[11px] text-[#1F2933]/70">
                    {gpsStatus || 'Only shared during active deliveries; stops automatically when delivered.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGpsConsent((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                  gpsConsent
                    ? 'bg-[#2E9E5B] text-white'
                    : 'bg-[#EAF2FB] text-[#1E5FA8]'
                }`}
              >
                {gpsConsent ? 'GPS On' : 'Enable GPS'}
              </button>
            </div>

            {error && (
              <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {error}
              </p>
            )}

            {/* Active / Completed Filter */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFilterTab('active')}
                className={`min-h-[42px] rounded-2xl text-xs font-extrabold border cursor-pointer ${
                  filterTab === 'active'
                    ? 'bg-[#1E5FA8] text-white border-[#1E5FA8]'
                    : 'bg-white text-[#1F2933] border-amber-200'
                }`}
              >
                Active & Pending ({orders.filter((o) => !['Delivered', 'Rejected', 'Failed'].includes(o.status)).length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('done')}
                className={`min-h-[42px] rounded-2xl text-xs font-extrabold border cursor-pointer ${
                  filterTab === 'done'
                    ? 'bg-[#1E5FA8] text-white border-[#1E5FA8]'
                    : 'bg-white text-[#1F2933] border-amber-200'
                }`}
              >
                Completed ({orders.filter((o) => ['Delivered', 'Rejected', 'Failed'].includes(o.status)).length})
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-amber-200 p-10 text-center space-y-2">
                <Package className="w-10 h-10 text-[#1E5FA8] mx-auto" aria-hidden="true" />
                <p className="font-bold text-[#1F2933]">{t('deliv.noOrders')}</p>
              </div>
            ) : (
              filteredOrders.map((order) => {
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
                      <div>
                        <span className="font-mono font-extrabold text-base text-[#1E5FA8]">
                          {order.orderCode}
                        </span>
                        {typeof order.distanceKm === 'number' && (
                          <span className="ml-2 text-xs font-bold text-slate-500">
                            {order.distanceKm.toFixed(1)} km
                          </span>
                        )}
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          order.status === 'Delivered'
                            ? 'bg-[#E9F7EF] text-[#237D47]'
                            : order.status === 'Rejected' || order.status === 'Failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#EAF2FB] text-[#1E5FA8]'
                        }`}
                      >
                        {statusBadgeLabel(order.status)}
                      </span>
                    </div>

                    <div className="space-y-1 text-sm">
                      <p className="font-extrabold text-[#1F2933]">{order.customerName}</p>
                      <p className="text-[#1F2933]/80">{order.address}</p>
                      {order.landmark && (
                        <p className="text-xs text-[#1F2933]/70">
                          Landmark: {order.landmark}
                        </p>
                      )}
                      {order.notes && (
                        <p className="text-xs text-[#1E5FA8] font-semibold">
                          {order.notes}
                        </p>
                      )}
                      {order.failureReason && (
                        <p className="text-xs text-rose-700 font-semibold">
                          Reason: {order.failureReason}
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
                      <div className="space-y-2">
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

                        <div className="grid grid-cols-2 gap-2">
                          {['Placed', 'Confirmed', 'Packed'].includes(order.status) && (
                            <button
                              type="button"
                              onClick={() =>
                                setExceptionTarget({
                                  orderId: order.id,
                                  orderCode: order.orderCode,
                                  action: 'Rejected',
                                })
                              }
                              className="min-h-[40px] rounded-xl border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reject Order</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setExceptionTarget({
                                orderId: order.id,
                                orderCode: order.orderCode,
                                action: 'Failed',
                              })
                            }
                            className="min-h-[40px] rounded-xl border border-amber-300 text-amber-800 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer col-span-1"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Failed Delivery</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Reason Modal for Rejected / Failed */}
        {exceptionTarget && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-sm w-full space-y-4 shadow-xl">
              <h3 className="text-base font-extrabold text-[#1F2933]">
                {exceptionTarget.action} — {exceptionTarget.orderCode}
              </h3>
              <div>
                <label htmlFor="exception-reason" className="block text-xs font-bold text-[#1F2933] mb-1">
                  Required Reason
                </label>
                <textarea
                  id="exception-reason"
                  rows={3}
                  required
                  value={failureReason}
                  onChange={(e) => setFailureReason(e.target.value)}
                  placeholder="e.g. Customer unreachable, wrong address, shop closed..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setExceptionTarget(null); setFailureReason(''); }}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-[#1F2933] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!failureReason.trim() || updatingOrderId === exceptionTarget.orderId}
                  onClick={() =>
                    handleAdvanceStatus(
                      exceptionTarget.orderId,
                      exceptionTarget.action,
                      failureReason.trim()
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Confirm {exceptionTarget.action}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

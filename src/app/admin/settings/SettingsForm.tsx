'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useShopSettings } from '@/context/ShopSettingsContext';
import type { ShopSettingsData } from '@/lib/catalog';
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Navigation,
  Database,
  ShieldCheck,
  RefreshCw,
  IndianRupee,
  Truck,
  Plus,
  Trash2,
} from 'lucide-react';

interface FeeRuleItem {
  id: string;
  name: string;
  minKm: number;
  maxKm: number;
  feeInr: number;
  isFirstOnly: boolean;
  isActive: boolean;
}

export default function SettingsForm({
  initialSettings,
}: {
  initialSettings: ShopSettingsData;
}) {
  const router = useRouter();
  const { refreshSettings } = useShopSettings();

  const [shopName, setShopName] = useState(initialSettings.shopName || '');
  const [phone, setPhone] = useState(initialSettings.phone || '');
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialSettings.whatsappNumber || ''
  );
  const [landmark, setLandmark] = useState(initialSettings.landmark || '');
  const [address, setAddress] = useState(initialSettings.address || '');
  const [openingHours, setOpeningHours] = useState(initialSettings.openingHours || '');
  const [openHour, setOpenHour] = useState(String(initialSettings.openHour ?? 5));
  const [closeHour, setCloseHour] = useState(String(initialSettings.closeHour ?? 22));
  const [googleMapsUrl, setGoogleMapsUrl] = useState(initialSettings.googleMapsUrl || '');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    initialSettings.googleReviewUrl || ''
  );
  const [todayMilkPrice, setTodayMilkPrice] = useState(
    String(initialSettings.todayMilkPrice ?? 70)
  );
  const [todayCurdPrice, setTodayCurdPrice] = useState(
    String(initialSettings.todayCurdPrice ?? 70)
  );

  const [shopLat, setShopLat] = useState(String(initialSettings.shopLat ?? 16.4307));
  const [shopLng, setShopLng] = useState(String(initialSettings.shopLng ?? 81.1167));
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  // Delivery pricing rules
  const [freeDeliveryKm, setFreeDeliveryKm] = useState(
    String(initialSettings.freeDeliveryKm ?? 1)
  );
  const [perKmRate, setPerKmRate] = useState(String(initialSettings.perKmRate ?? 8));
  const [minDeliveryCharge, setMinDeliveryCharge] = useState(
    String(initialSettings.minDeliveryCharge ?? 10)
  );
  const [maxDeliveryKm, setMaxDeliveryKm] = useState(
    String(initialSettings.maxDeliveryKm ?? 10)
  );
  const [repeatFreeZoneCharge, setRepeatFreeZoneCharge] = useState(
    String(initialSettings.repeatFreeZoneCharge ?? 0)
  );
  const [upiQrImageUrl, setUpiQrImageUrl] = useState(
    initialSettings.upiQrImageUrl || '/images/shop-upi-qr.jpg'
  );
  const [upiId, setUpiId] = useState(initialSettings.upiId || '');
  const [upiRecipientName, setUpiRecipientName] = useState(
    initialSettings.upiRecipientName || initialSettings.shopName || 'Vani Milk Center'
  );
  const [uploadingQr, setUploadingQr] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // DB Status & Admin Profile
  const [dbStatus, setDbStatus] = useState<{ status?: string; message?: string } | null>(
    null
  );
  const [isSeedingDb, setIsSeedingDb] = useState(false);

  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [feeRules, setFeeRules] = useState<FeeRuleItem[]>([]);
  const [ruleName, setRuleName] = useState('');
  const [ruleMinKm, setRuleMinKm] = useState('1');
  const [ruleMaxKm, setRuleMaxKm] = useState('3');
  const [ruleFeeInr, setRuleFeeInr] = useState('20');
  const [savingRule, setSavingRule] = useState(false);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    fetch('/api/database/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setDbStatus(d))
      .catch(() => {});

    fetch('/api/auth/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.admin) {
          setAdminName(d.admin.name || '');
          setAdminEmail(d.admin.email || '');
        }
      })
      .catch(() => {});

    fetch('/api/admin/delivery-rules')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.rules) setFeeRules(d.rules);
      })
      .catch(() => {});
  }, []);

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    try {
      const res = await fetch('/api/admin/delivery-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: ruleName.trim(),
          minKm: Number(ruleMinKm),
          maxKm: Number(ruleMaxKm),
          feeInr: Number(ruleFeeInr),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add rule');
      setFeeRules((prev) => [...prev, data.rule]);
      setRuleName('');
      notify('Custom distance slab added.');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to add slab', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/delivery-rules?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setFeeRules((prev) => prev.filter((r) => r.id !== id));
        notify('Slab deleted.');
      }
    } catch {
      notify('Delete failed', 'error');
    }
  };

  const handleDetectShopLocation = () => {
    if (!navigator.geolocation) return;
    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setShopLat(pos.coords.latitude.toFixed(6));
        setShopLng(pos.coords.longitude.toFixed(6));
        setIsDetectingGps(false);
        notify('Shop GPS coordinates updated in form.');
      },
      () => {
        setIsDetectingGps(false);
        notify('Could not read GPS location.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveShopSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopName,
          phone,
          whatsappNumber,
          landmark,
          address,
          openingHours,
          openHour: parseInt(openHour, 10) || 5,
          closeHour: parseInt(closeHour, 10) || 22,
          googleMapsUrl,
          googleReviewUrl,
          todayMilkPrice: Number.isFinite(parseFloat(todayMilkPrice)) ? parseFloat(todayMilkPrice) : 70,
          todayCurdPrice: Number.isFinite(parseFloat(todayCurdPrice)) ? parseFloat(todayCurdPrice) : 70,
          shopLat: Number.isFinite(parseFloat(shopLat)) ? parseFloat(shopLat) : 16.4307,
          shopLng: Number.isFinite(parseFloat(shopLng)) ? parseFloat(shopLng) : 81.1167,
          freeDeliveryKm: Number.isFinite(parseFloat(freeDeliveryKm)) ? parseFloat(freeDeliveryKm) : 1,
          perKmRate: Number.isFinite(parseFloat(perKmRate)) ? parseFloat(perKmRate) : 8,
          minDeliveryCharge: Number.isFinite(parseFloat(minDeliveryCharge)) ? parseFloat(minDeliveryCharge) : 10,
          maxDeliveryKm: Number.isFinite(parseFloat(maxDeliveryKm)) ? parseFloat(maxDeliveryKm) : 10,
          repeatFreeZoneCharge: Number.isFinite(parseFloat(repeatFreeZoneCharge)) ? parseFloat(repeatFreeZoneCharge) : 0,
          upiQrImageUrl: upiQrImageUrl.trim() || '/images/shop-upi-qr.jpg',
          upiId: upiId.trim(),
          upiRecipientName: upiRecipientName.trim() || shopName || 'Vani Milk Center',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      notify('Settings saved! Public storefront updated.');
      await refreshSettings();
      router.refresh();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncDatabase = async () => {
    setIsSeedingDb(true);
    try {
      const res = await fetch('/api/database/status', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Database sync failed');
      notify(data.message || 'Database synced.');
      const statusRes = await fetch('/api/database/status');
      if (statusRes.ok) setDbStatus(await statusRes.json());
      router.refresh();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Sync failed', 'error');
    } finally {
      setIsSeedingDb(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: adminName,
          email: adminEmail,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile');
      notify('Admin credentials updated.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Profile update failed', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-black text-slate-900">
          Shop, Today&apos;s Rates &amp; Delivery Settings
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Edit daily milk/curd prices, hours, address landmark, review link, and distance delivery pricing without touching code.
        </p>
      </div>

      {notification && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-xs font-bold ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Main Shop & Pricing Settings Form */}
      <form
        onSubmit={handleSaveShopSettings}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-8"
      >
        {/* Today's Rates */}
        <div className="space-y-4">
          <h3 className="font-extrabold text-base text-[#1E5FA8] flex items-center gap-2">
            <IndianRupee className="w-4 h-4" />
            <span>Today&apos;s Top Strip Rates</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Today&apos;s Milk Price (₹ / Litre)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={todayMilkPrice}
                onChange={(e) => setTodayMilkPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Today&apos;s Curd Price (₹ / kg)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={todayCurdPrice}
                onChange={(e) => setTodayCurdPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        {/* Shop Contact, Landmark & Hours */}
        <div className="space-y-4 pt-6 border-t border-slate-100">
          <h3 className="font-extrabold text-base text-[#1E5FA8]">
            Shop Contact, Landmark &amp; Hours
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Shop Name
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                WhatsApp Number (with 91)
              </label>
              <input
                type="text"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Plain Address with Landmark
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Main Road, Near Ramalayam Temple, Gopuvanipalem"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Full Address &amp; Plus Code
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Hours Label
              </label>
              <input
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Open Hour (0-23 IST)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={openHour}
                  onChange={(e) => setOpenHour(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Close Hour (1-24 IST)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={closeHour}
                  onChange={(e) => setCloseHour(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Google Maps Link
              </label>
              <input
                type="url"
                value={googleMapsUrl}
                onChange={(e) => setGoogleMapsUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Google Review Link
              </label>
              <input
                type="url"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://g.page/r/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Shop UPI QR Payment Settings */}
        <div className="space-y-4 pt-6 border-t border-slate-100">
          <h3 className="font-extrabold text-base text-[#1E5FA8]">
            Shop UPI QR Code &amp; Payment Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-3 flex flex-col items-center gap-2">
              <div className="w-32 h-32 rounded-xl overflow-hidden bg-black border border-slate-800 p-1 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={upiQrImageUrl || '/images/shop-upi-qr.jpg'}
                  alt="Active Shop UPI QR Code"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 text-center">
                Original Shop QR Preview
              </span>
            </div>

            <div className="sm:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  UPI Recipient Name
                </label>
                <input
                  type="text"
                  value={upiRecipientName}
                  onChange={(e) => setUpiRecipientName(e.target.value)}
                  placeholder="Vani Milk Center"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Verified UPI ID (Optional)
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. 7995597719@ybl"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Shop UPI QR Image Path / URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={upiQrImageUrl}
                    onChange={(e) => setUpiQrImageUrl(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono"
                  />
                  <label className="px-3.5 py-2 rounded-xl bg-[#EAF2FB] text-[#1E5FA8] text-xs font-bold cursor-pointer text-center shrink-0">
                    {uploadingQr ? 'Uploading...' : 'Replace QR Image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingQr(true);
                        try {
                          const fd = new FormData();
                          fd.append('file', file);
                          const res = await fetch('/api/upload', { method: 'POST', body: fd });
                          const d = await res.json();
                          if (res.ok && d.url) {
                            setUpiQrImageUrl(d.url);
                            notify('QR image uploaded. Save Shop Settings to publish.');
                          } else {
                            notify(d.error || 'Upload failed', 'error');
                          }
                        } finally {
                          setUploadingQr(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Shop Coordinates & Distance Delivery Pricing */}
        <div className="space-y-4 pt-6 border-t border-slate-100">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-extrabold text-base text-[#1E5FA8] flex items-center gap-2">
              <Truck className="w-4 h-4" />
              <span>Distance-Based Delivery Pricing &amp; Shop GPS</span>
            </h3>
            <button
              type="button"
              onClick={handleDetectShopLocation}
              disabled={isDetectingGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-[#1E5FA8] text-xs font-bold border border-sky-200 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{isDetectingGps ? 'Detecting...' : 'Use Current Shop GPS'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Shop Latitude
              </label>
              <input
                type="text"
                value={shopLat}
                onChange={(e) => setShopLat(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Shop Longitude
              </label>
              <input
                type="text"
                value={shopLng}
                onChange={(e) => setShopLng(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Free Distance (km)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={freeDeliveryKm}
                onChange={(e) => setFreeDeliveryKm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Per-km Rate beyond free km (₹)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={perKmRate}
                onChange={(e) => setPerKmRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Minimum Charge beyond free km (₹)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={minDeliveryCharge}
                onChange={(e) => setMinDeliveryCharge(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Max Delivery Distance (km)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={maxDeliveryKm}
                onChange={(e) => setMaxDeliveryKm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Repeat Order Charge within Free Distance (₹, default 0)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={repeatFreeZoneCharge}
                onChange={(e) => setRepeatFreeZoneCharge(e.target.value)}
                className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-sm shadow cursor-pointer disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save All Shop &amp; Delivery Settings</span>
        </button>
      </form>

      {/* Optional Distance Slabs (delivery_fee_rules) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="font-extrabold text-base text-slate-900">
            Custom Distance Fee Slabs (Optional)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            If configured, matching slabs override the per-km calculation beyond the free 1 km first-order zone.
          </p>
        </div>

        <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <input
            type="text"
            required
            value={ruleName}
            onChange={(e) => setRuleName(e.target.value)}
            placeholder="Slab Name (e.g. 1-2 km)"
            className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium"
          />
          <input
            type="number"
            step="0.5"
            min="0"
            required
            value={ruleMinKm}
            onChange={(e) => setRuleMinKm(e.target.value)}
            placeholder="Min km"
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
          />
          <input
            type="number"
            step="0.5"
            min="0.5"
            required
            value={ruleMaxKm}
            onChange={(e) => setRuleMaxKm(e.target.value)}
            placeholder="Max km"
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              required
              value={ruleFeeInr}
              onChange={(e) => setRuleFeeInr(e.target.value)}
              placeholder="₹ Fee"
              className="w-20 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
            />
            <button
              type="submit"
              disabled={savingRule}
              className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#1E5FA8] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </form>

        {feeRules.length > 0 && (
          <div className="divide-y divide-slate-100 text-xs">
            {feeRules.map((rule) => (
              <div key={rule.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{rule.name}</span>{' '}
                  <span className="text-slate-500">
                    ({rule.minKm} – {rule.maxKm} km) → ₹{rule.feeInr}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteRule(rule.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label="Delete rule"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Database Sync Card */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Database className="w-6 h-6 text-emerald-400 shrink-0" />
          <div>
            <h3 className="font-bold text-base">
              PostgreSQL Database ({dbStatus?.status || 'checking...'})
            </h3>
            <p className="text-xs text-slate-300">
              {dbStatus?.message || 'Ensure schema is pushed before syncing default seed data.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSyncDatabase}
          disabled={isSeedingDb}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isSeedingDb ? 'animate-spin' : ''}`} />
          <span>Sync Default Data</span>
        </button>
      </div>

      {/* Admin Credentials */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4"
      >
        <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1E5FA8]" />
          <span>Admin Account &amp; Password</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            placeholder="Admin Name"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
          <input
            type="email"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="Admin Email"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Password (to change password)"
            autoComplete="current-password"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New Password (min 6 chars)"
            autoComplete="new-password"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={isSavingProfile}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
        >
          {isSavingProfile ? 'Updating...' : 'Update Admin Profile'}
        </button>
      </form>
    </div>
  );
}

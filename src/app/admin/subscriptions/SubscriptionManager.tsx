'use client';

import React, { useState } from 'react';
import {
  CalendarClock,
  Plus,
  PauseCircle,
  PlayCircle,
  XCircle,
  Sparkles,
  Loader2,
  Phone,
} from 'lucide-react';
import { formatINR, formatDate } from '@/lib/utils';

export interface SubscriptionItem {
  id: string;
  customerName: string;
  customerPhone: string;
  address: string;
  milkType: string;
  dailyQtyLabel: string;
  deliverySlot: string;
  startDate: string | Date;
  endDate: string | Date | null;
  status: string;
  paymentStatus: string;
  monthlyAmount: number;
  deliveries?: Array<{ id: string; deliveryDate: string | Date; slot: string; status: string }>;
}

export default function SubscriptionManager({
  initialSubscriptions,
}: {
  initialSubscriptions: SubscriptionItem[];
}) {
  const [subs, setSubs] = useState<SubscriptionItem[]>(initialSubscriptions);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [milkType, setMilkType] = useState('Buffalo Milk');
  const [dailyQtyLabel, setDailyQtyLabel] = useState('1 Litre');
  const [deliverySlot, setDeliverySlot] = useState('Morning');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice('');
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          address,
          milkType,
          dailyQtyLabel,
          deliverySlot,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create');
      setSubs((prev) => [data.subscription, ...prev]);
      setCustomerName('');
      setCustomerPhone('');
      setAddress('');
      setNotice('Subscription created.');
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Failed');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdate = async (id: string, patch: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok) {
        setSubs((prev) =>
          prev.map((s) => (s.id === id ? { ...s, ...data.subscription } : s))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleGenerateDaily = async () => {
    setGenerating(true);
    setNotice('');
    try {
      const res = await fetch('/api/subscriptions/generate', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setNotice(
        `Daily records synced: ${data.createdDeliveries} new delivery entries generated (${data.activeSubscriptions} active plans).`
      );
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#1E5FA8]" />
            <span>Monthly Milk Subscriptions</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Pause, resume, update payment status, and generate duplicate-safe daily delivery sheets.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateDaily}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>Generate Today&apos;s Deliveries</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {notice}
        </div>
      )}

      {/* Create Subscription Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <input
          type="text"
          required
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Customer Name"
          className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
        <input
          type="tel"
          required
          maxLength={10}
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          placeholder="10-digit Phone"
          className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
        <input
          type="text"
          required
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Address / Street"
          className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
        <select
          value={milkType}
          onChange={(e) => setMilkType(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold"
        >
          <option value="Buffalo Milk">Buffalo Milk</option>
          <option value="Cow Milk">Cow Milk</option>
          <option value="Cow & Buffalo Milk">Cow &amp; Buffalo Milk</option>
        </select>
        <select
          value={dailyQtyLabel}
          onChange={(e) => setDailyQtyLabel(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold"
        >
          <option value="500 ml">500 ml</option>
          <option value="1 Litre">1 Litre</option>
          <option value="1.5 Litres">1.5 Litres</option>
          <option value="2 Litres">2 Litres</option>
        </select>
        <div className="flex gap-2">
          <select
            value={deliverySlot}
            onChange={(e) => setDeliverySlot(e.target.value)}
            className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold"
          >
            <option value="Morning">Morning</option>
            <option value="Evening">Evening</option>
            <option value="Morning & Evening">Both</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2.5 rounded-xl bg-[#1E5FA8] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Plan</span>
          </button>
        </div>
      </form>

      {/* Subscriptions List */}
      <div className="space-y-3">
        {subs.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No monthly milk subscriptions recorded yet.
          </div>
        ) : (
          subs.map((sub) => (
            <div
              key={sub.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-slate-900">{sub.customerName}</span>
                  <a
                    href={`tel:${sub.customerPhone}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1E5FA8]"
                  >
                    <Phone className="w-3 h-3" /> {sub.customerPhone}
                  </a>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      sub.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : sub.status === 'PAUSED'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {sub.milkType} · <strong>{sub.dailyQtyLabel}</strong> ({sub.deliverySlot}) · Est. {formatINR(sub.monthlyAmount)}/mo
                </p>
                <p className="text-[11px] text-slate-500">
                  {sub.address} · Start: {formatDate(sub.startDate)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdate(sub.id, {
                      paymentStatus: sub.paymentStatus === 'PAID' ? 'PENDING' : 'PAID',
                    })
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    sub.paymentStatus === 'PAID'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {sub.paymentStatus === 'PAID' ? 'Monthly Paid' : 'Mark Paid'}
                </button>

                {sub.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => handleUpdate(sub.id, { status: 'PAUSED' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer"
                  >
                    <PauseCircle className="w-3.5 h-3.5" /> Pause
                  </button>
                ) : sub.status !== 'CANCELLED' ? (
                  <button
                    type="button"
                    onClick={() => handleUpdate(sub.id, { status: 'ACTIVE' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Activate
                  </button>
                ) : null}

                {sub.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => handleUpdate(sub.id, { status: 'CANCELLED' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

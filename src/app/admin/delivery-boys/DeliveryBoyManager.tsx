'use client';

import React, { useState } from 'react';
import {
  UserPlus,
  KeyRound,
  RefreshCw,
  ShieldOff,
  ShieldCheck,
  Trash2,
  Copy,
  Check,
  Phone,
  Loader2,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

export interface DeliveryBoyItem {
  id: string;
  name: string;
  phone: string;
  tokenCode: string | null;
  tokenActive: boolean;
  tokenCreatedAt: string | Date | null;
  isActive: boolean;
  _count?: { orders: number };
}

export default function DeliveryBoyManager({
  initialDeliveryBoys,
}: {
  initialDeliveryBoys: DeliveryBoyItem[];
}) {
  const [boys, setBoys] = useState<DeliveryBoyItem[]>(initialDeliveryBoys);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(
    null
  );

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3500);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch('/api/admin/delivery-boys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add');
      setBoys([data.deliveryBoy, ...boys]);
      setName('');
      setPhone('');
      flash(`Added ${data.deliveryBoy.name} with token ${data.deliveryBoy.tokenCode}`);
    } catch (err: unknown) {
      flash(err instanceof Error ? err.message : 'Failed to add', 'err');
    } finally {
      setAdding(false);
    }
  };

  const handleAction = async (
    id: string,
    action: 'regenerate_token' | 'deactivate_token' | 'activate_token'
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/delivery-boys/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      setBoys(boys.map((b) => (b.id === id ? data.deliveryBoy : b)));
      if (action === 'regenerate_token') {
        flash(`New token generated: ${data.deliveryBoy.tokenCode}`);
      } else if (action === 'deactivate_token') {
        flash('Token deactivated immediately.');
      } else {
        flash('Token reactivated.');
      }
    } catch (err: unknown) {
      flash(err instanceof Error ? err.message : 'Action failed', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (boy: DeliveryBoyItem) => {
    if (!confirm(`Remove ${boy.name}? Any active orders will be unassigned.`)) return;
    setBusyId(boy.id);
    try {
      const res = await fetch(`/api/admin/delivery-boys/${boy.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove');
      setBoys(boys.filter((b) => b.id !== boy.id));
      flash(`Removed ${boy.name}`);
    } catch (err: unknown) {
      flash(err instanceof Error ? err.message : 'Remove failed', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const copyToken = (id: string, token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <h2 className="text-xl font-black text-slate-900">
          Delivery Boys &amp; Access Tokens
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Add delivery riders and generate short, phone-friendly tokens for{' '}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded">/delivery</code>.
          Deactivating or regenerating a token blocks the old token immediately.
        </p>

        {message && (
          <div
            className={`mt-4 p-3 rounded-xl text-xs font-bold ${
              message.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleAdd} className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Delivery Boy Name (e.g. Raju)"
            className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium"
          />
          <input
            type="tel"
            required
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit Phone Number"
            className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
          >
            {adding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>Add &amp; Generate Token</span>
          </button>
        </form>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {boys.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No delivery boys added yet. Add one above to generate a token.
          </div>
        ) : (
          boys.map((boy) => (
            <div
              key={boy.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {boy.name}
                  </h3>
                  <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{boy.phone}</span>
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    boy.tokenActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {boy.tokenActive ? 'Token Active' : 'Token Deactivated'}
                </span>
              </div>

              {/* Token Box */}
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                    <KeyRound className="w-3 h-3" />
                    <span>Access Token</span>
                  </span>
                  <p className="font-mono text-lg font-black text-[#1E5FA8] tracking-widest mt-0.5">
                    {boy.tokenCode || '—'}
                  </p>
                  {boy.tokenCreatedAt && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Created: {formatDate(boy.tokenCreatedAt)}
                    </p>
                  )}
                </div>

                {boy.tokenCode && (
                  <button
                    type="button"
                    onClick={() => copyToken(boy.id, boy.tokenCode!)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === boy.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === boy.id}
                  onClick={() => handleAction(boy.id, 'regenerate_token')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold border border-sky-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate Token</span>
                </button>

                {boy.tokenActive ? (
                  <button
                    type="button"
                    disabled={busyId === boy.id}
                    onClick={() => handleAction(boy.id, 'deactivate_token')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200 cursor-pointer"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>Deactivate</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === boy.id}
                    onClick={() => handleAction(boy.id, 'activate_token')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Activate</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyId === boy.id}
                  onClick={() => handleRemove(boy)}
                  aria-label={`Remove ${boy.name}`}
                  className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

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
  MapPin,
  Lock,
  Sparkles,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

export interface DeliveryBoyItem {
  id: string;
  employeeId?: string | null;
  name: string;
  phone: string;
  assignedArea?: string | null;
  tokenCode: string | null;
  tokenActive: boolean;
  tokenCreatedAt: string | Date | null;
  isActive: boolean;
  isOnShift?: boolean;
  isActivated?: boolean;
  pendingInvite?: { id: string; expiresAt: string | Date; createdAt: string | Date } | null;
  lastLocation?: {
    lat: number;
    lng: number;
    accuracyM: number | null;
    recordedAt: string | Date;
  } | null;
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
  const [assignedArea, setAssignedArea] = useState('Gopuvanipalem');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedInvite, setRevealedInvite] = useState<{
    name: string;
    employeeId: string;
    token: string;
  } | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(
    null
  );

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch('/api/admin/delivery-boys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, assignedArea }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add');
      setBoys([data.deliveryBoy, ...boys]);
      setName('');
      setPhone('');
      if (data.invitationToken) {
        setRevealedInvite({
          name: data.deliveryBoy.name,
          employeeId: data.deliveryBoy.employeeId || '',
          token: data.invitationToken,
        });
      }
      flash(
        `Added ${data.deliveryBoy.name} (${data.deliveryBoy.employeeId || 'Rider'})`
      );
    } catch (err: unknown) {
      flash(err instanceof Error ? err.message : 'Failed to add', 'err');
    } finally {
      setAdding(false);
    }
  };

  const handleAction = async (
    id: string,
    action:
      | 'regenerate_token'
      | 'deactivate_token'
      | 'activate_token'
      | 'generate_invite'
      | 'revoke_invites'
      | 'reset_credentials'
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
      setBoys(boys.map((b) => (b.id === id ? { ...b, ...data.deliveryBoy } : b)));

      if (data.invitationToken) {
        setRevealedInvite({
          name: data.deliveryBoy.name,
          employeeId: data.deliveryBoy.employeeId || '',
          token: data.invitationToken,
        });
        flash('Single-use invitation token generated (valid 48h). Share once!');
      } else if (action === 'regenerate_token') {
        flash(`New quick token generated: ${data.deliveryBoy.tokenCode}`);
      } else if (action === 'deactivate_token') {
        flash('Token deactivated immediately.');
      } else if (action === 'activate_token') {
        flash('Token reactivated.');
      } else if (action === 'revoke_invites') {
        flash('Pending invite tokens revoked.');
      } else if (action === 'reset_credentials') {
        flash('Credentials reset. Generate a new invite token to activate.');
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

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <h2 className="text-xl font-black text-slate-900">
          Delivery Boys &amp; Secure Tokens
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Add riders, issue single-use SHA-256 hashed activation invites (48h expiry) or short quick tokens for{' '}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded">/delivery</code>, and monitor active GPS timestamps.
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

        {revealedInvite && (
          <div className="mt-4 p-4 rounded-2xl bg-sky-50 border border-sky-300 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-sky-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>One-Time Activation Token Ready ({revealedInvite.name})</span>
              </span>
              <button
                type="button"
                onClick={() => setRevealedInvite(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-sky-900">
                Employee ID: <strong className="font-mono">{revealedInvite.employeeId}</strong> · Invite Token ID:{' '}
                <strong className="font-mono bg-white px-2 py-0.5 rounded border border-sky-200">
                  {revealedInvite.token}
                </strong>
              </p>
              <button
                type="button"
                onClick={() => copyText('invite-banner', `${revealedInvite.employeeId} / ${revealedInvite.token}`)}
                className="px-3 py-1 rounded-xl bg-white border border-sky-200 text-xs font-bold text-sky-900 inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'invite-banner' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy ID &amp; Token</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-sky-800">
              Save or share this now — only the cryptographic hash is stored in the database.
            </p>
          </div>
        )}

        <form onSubmit={handleAdd} className="mt-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Delivery Boy Name"
            className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium"
          />
          <input
            type="tel"
            required
            maxLength={15}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit Phone"
            className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium"
          />
          <input
            type="text"
            value={assignedArea}
            onChange={(e) => setAssignedArea(e.target.value)}
            placeholder="Assigned Area"
            className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>Add &amp; Generate Token ID</span>
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {boys.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No delivery boys added yet. Add one above to generate an Employee ID &amp; token.
          </div>
        ) : (
          boys.map((boy) => (
            <div
              key={boy.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      {boy.name}
                    </h3>
                    {boy.employeeId && (
                      <span className="font-mono text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        {boy.employeeId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 flex items-center gap-2 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {boy.phone}
                    </span>
                    {boy.assignedArea && <span>· {boy.assignedArea}</span>}
                    {boy._count && <span>· {boy._count.orders} orders</span>}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      boy.isActivated
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {boy.isActivated ? 'Password Activated' : 'Invite Pending'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      boy.tokenActive
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {boy.tokenActive ? 'Quick Token On' : 'Quick Token Off'}
                  </span>
                </div>
              </div>

              {/* Last Known GPS if any */}
              {boy.lastLocation && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    Last GPS: {boy.lastLocation.lat.toFixed(4)}, {boy.lastLocation.lng.toFixed(4)}
                  </span>
                  <span className="text-emerald-700">
                    {formatDate(boy.lastLocation.recordedAt)}
                  </span>
                </div>
              )}

              {/* Quick Token Box */}
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                    <KeyRound className="w-3 h-3" />
                    <span>Quick Access Token</span>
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
                    onClick={() => copyText(boy.id, boy.tokenCode!)}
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
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === boy.id}
                  onClick={() => handleAction(boy.id, 'generate_invite')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold border border-indigo-200 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>New Invite Token</span>
                </button>

                <button
                  type="button"
                  disabled={busyId === boy.id}
                  onClick={() => handleAction(boy.id, 'regenerate_token')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold border border-sky-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>New Quick Token</span>
                </button>

                {boy.tokenActive ? (
                  <button
                    type="button"
                    disabled={busyId === boy.id}
                    onClick={() => handleAction(boy.id, 'deactivate_token')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200 cursor-pointer"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>Deactivate Token</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === boy.id}
                    onClick={() => handleAction(boy.id, 'activate_token')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Activate Token</span>
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyId === boy.id}
                    onClick={() => handleAction(boy.id, 'reset_credentials')}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Reset Login</span>
                  </button>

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
            </div>
          ))
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Boxes, AlertTriangle, CheckCircle2, Save, Loader2 } from 'lucide-react';
import { formatINR } from '@/lib/utils';

interface InventoryRow {
  id: string;
  packSize: string;
  price: number | null;
  stockQuantity: number;
  isAvailable: boolean;
  product: { id: string; name: string; isActive: boolean };
  inventory?: { lowStockThreshold: number; lastRestockedAt: string | Date | null } | null;
}

export default function InventoryManager({
  initialItems,
}: {
  initialItems: InventoryRow[];
}) {
  const [items, setItems] = useState<InventoryRow[]>(initialItems);
  const [edits, setEdits] = useState<Record<string, { qty: string; threshold: string }>>(() => {
    const map: Record<string, { qty: string; threshold: string }> = {};
    for (const it of initialItems) {
      map[it.id] = {
        qty: String(it.stockQuantity),
        threshold: String(it.inventory?.lowStockThreshold ?? 15),
      };
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const handleSave = async (variantId: string) => {
    const rowEdit = edits[variantId];
    if (!rowEdit) return;
    setSavingId(variantId);
    setNotice('');
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId,
          stockQuantity: Number(rowEdit.qty),
          lowStockThreshold: Number(rowEdit.threshold),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update stock');
      setItems((prev) =>
        prev.map((it) =>
          it.id === variantId
            ? {
                ...it,
                stockQuantity: data.variant.stockQuantity,
                isAvailable: data.variant.isAvailable,
                inventory: {
                  lowStockThreshold: Number(rowEdit.threshold),
                  lastRestockedAt: new Date().toISOString(),
                },
              }
            : it
        )
      );
      setNotice('Inventory updated and logged.');
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Boxes className="w-5 h-5 text-[#1E5FA8]" />
            <span>Stock &amp; Inventory Control</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Exact stock counts stay strictly in Admin. Public customers only see Available or Sold out.
          </p>
        </div>
        {notice && (
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
            {notice}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Connect PostgreSQL and sync catalog settings to manage live inventory.
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                <tr>
                  <th className="px-5 py-3.5">Product &amp; Pack</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Stock Qty</th>
                  <th className="px-5 py-3.5">Alert Threshold</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const threshold = Number(edits[item.id]?.threshold ?? 15);
                  const qty = Number(edits[item.id]?.qty ?? item.stockQuantity);
                  const isLow = qty <= threshold;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{item.product.name}</p>
                        <p className="text-slate-500">{item.packSize}</p>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-[#1E5FA8]">
                        {item.price !== null ? formatINR(item.price) : 'WhatsApp Quote'}
                      </td>
                      <td className="px-5 py-3.5">
                        <input
                          type="number"
                          min={0}
                          value={edits[item.id]?.qty ?? String(item.stockQuantity)}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [item.id]: {
                                qty: e.target.value,
                                threshold: prev[item.id]?.threshold ?? '15',
                              },
                            }))
                          }
                          aria-label={`Stock for ${item.product.name} ${item.packSize}`}
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-bold text-slate-900"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <input
                          type="number"
                          min={0}
                          value={edits[item.id]?.threshold ?? '15'}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [item.id]: {
                                qty: prev[item.id]?.qty ?? String(item.stockQuantity),
                                threshold: e.target.value,
                              },
                            }))
                          }
                          aria-label={`Low stock alert threshold for ${item.product.name} ${item.packSize}`}
                          className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        {qty <= 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold">
                            <AlertTriangle className="w-3 h-3" /> Sold out
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold">
                            <AlertTriangle className="w-3 h-3" /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-3 h-3" /> In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={savingId === item.id}
                          onClick={() => handleSave(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E5FA8] text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          {savingId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Save</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

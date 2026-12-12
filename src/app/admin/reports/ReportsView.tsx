'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Printer, Loader2 } from 'lucide-react';
import { formatINR } from '@/lib/utils';

interface ReportPayload {
  dailySales: number;
  weeklySales: number;
  monthlySales: number;
  totalOrders: number;
  deliveryChargesCollected: number;
  freeDeliveryOrders: number;
  subscriptionRevenue: number;
  productWiseSales: Array<{ name: string; quantity: number; revenue: number }>;
  deliveryBoyPerformance: Array<{
    name: string;
    employeeId: string | null;
    assigned: number;
    delivered: number;
  }>;
}

export default function ReportsView() {
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/reports', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setReport(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1E5FA8] mx-auto" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#1E5FA8]" />
            <span>Business Reports &amp; Analytics</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Daily/weekly/monthly sales, delivery fee collection, product breakdown, and rider stats.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/admin/reports?format=csv"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E9E5B] text-white text-xs font-bold shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Daily Sales', value: formatINR(report?.dailySales ?? 0) },
          { label: 'Weekly Sales', value: formatINR(report?.weeklySales ?? 0) },
          { label: 'Monthly Sales', value: formatINR(report?.monthlySales ?? 0) },
          { label: 'Active Subscription Est.', value: formatINR(report?.subscriptionRevenue ?? 0) },
          { label: 'Total Valid Orders', value: String(report?.totalOrders ?? 0) },
          { label: 'Delivery Charges Collected', value: formatINR(report?.deliveryChargesCollected ?? 0) },
          { label: 'Free Delivery Orders', value: String(report?.freeDeliveryOrders ?? 0) },
          { label: 'Delivery Partners', value: String(report?.deliveryBoyPerformance?.length ?? 0) },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs"
          >
            <p className="text-xs font-bold text-slate-500">{card.label}</p>
            <p className="text-2xl font-black text-[#1E5FA8] mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
          <h3 className="font-extrabold text-sm text-slate-900">Product-Wise Sales</h3>
          {!report?.productWiseSales?.length ? (
            <p className="text-xs text-slate-500">No product sales data yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {report.productWiseSales.map((p) => (
                <div key={p.name} className="py-2.5 flex items-center justify-between">
                  <span className="font-bold text-slate-800">{p.name}</span>
                  <span className="text-slate-600">
                    {p.quantity} units · <strong className="text-[#1E5FA8]">{formatINR(p.revenue)}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
          <h3 className="font-extrabold text-sm text-slate-900">Delivery Boy Performance</h3>
          {!report?.deliveryBoyPerformance?.length ? (
            <p className="text-xs text-slate-500">No delivery rider records yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {report.deliveryBoyPerformance.map((boy) => (
                <div key={`${boy.name}-${boy.employeeId}`} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">{boy.name}</span>
                    {boy.employeeId && (
                      <span className="ml-2 font-mono text-[11px] text-slate-500">
                        ({boy.employeeId})
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-slate-700">
                    {boy.delivered} / {boy.assigned} delivered
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

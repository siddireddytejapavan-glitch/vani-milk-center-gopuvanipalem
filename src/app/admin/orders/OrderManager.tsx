'use client';

import React, { useState } from 'react';
import {
  Search,
  MessageCircle,
  Phone,
  MapPin,
  Trash2,
  Loader2,
  Plus,
  X,
  Truck,
  Calculator,
  Edit3,
  CheckCircle2,
  XCircle,
  QrCode,
  Banknote,
  ShieldCheck,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { formatINR, formatDate } from '@/lib/utils';
import {
  generateWhatsAppLink,
  generateCustomerOrderUpdateMessage,
} from '@/lib/whatsapp';

export interface OrderItemType {
  id: string;
  productName: string;
  packSize: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  address: string;
  landmark?: string | null;
  preferredTime?: string | null;
  paymentMethod?: string;
  paymentStatus?: string;
  upiTransactionRef?: string | null;
  paymentScreenshotUrl?: string | null;
  paymentConfirmedAt?: string | Date | null;
  paymentVerifiedBy?: string | null;
  paymentVerifiedAt?: string | Date | null;
  paymentVerificationNotes?: string | null;
  failureReason?: string | null;
  notes: string | null;
  subtotalAmount: number;
  distanceKm?: number | null;
  estimatedMinutes?: number | null;
  deliveryCharge: number;
  deliveryChargeOverridden?: boolean;
  isFirstOrder?: boolean;
  totalAmount: number;
  status: string;
  isFunctionOrder: boolean;
  deliveryBoyId?: string | null;
  deliveryBoy?: { id: string; name: string; phone: string } | null;
  createdAt: string | Date;
  items: OrderItemType[];
}

interface DeliveryBoyOption {
  id: string;
  name: string;
  phone: string;
}

const STATUS_OPTIONS = [
  'Placed',
  'Confirmed',
  'Packed',
  'Accepted',
  'Picked up',
  'Out for delivery',
  'Delivered',
  'Rejected',
  'Failed',
  'Cancelled',
];

export default function OrderManager({
  initialOrders,
  shopName,
  availableProducts = [],
  deliveryBoys = [],
}: {
  initialOrders: OrderRecord[];
  shopName: string;
  availableProducts?: Array<{
    id: string;
    name: string;
    variants: Array<{ id: string; packSize: string; price: number }>;
  }>;
  deliveryBoys?: DeliveryBoyOption[];
}) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [verifyNotesById, setVerifyNotesById] = useState<Record<string, string>>({});
  const [previewScreenshotUrl, setPreviewScreenshotUrl] = useState<string | null>(null);

  // Override delivery charge inline state
  const [overrideOrderId, setOverrideOrderId] = useState<string | null>(null);
  const [overrideValue, setOverrideValue] = useState('');

  // Create order modal (from WhatsApp)
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newBoyId, setNewBoyId] = useState('');
  const [newOverrideCharge, setNewOverrideCharge] = useState('');
  const [newItems, setNewItems] = useState<
    Array<{ variantId: string; productName: string; packSize: string; unitPrice: number; quantity: number }>
  >([]);
  const [justCreatedOrder, setJustCreatedOrder] = useState<OrderRecord | null>(null);

  // Estimated delivery charge tester
  const [testAddress, setTestAddress] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [testingEstimate, setTestingEstimate] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: string;
    distanceKm: number | null;
    deliveryCharge: number | null;
    isFirstOrder: boolean;
    reasonKey: string;
  } | null>(null);

  const [originUrl, setOriginUrl] = useState(
    'https://vani-milk-center-gopuvanipalem.vercel.app'
  );

  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOriginUrl(window.location.origin);
    }
  }, []);

  const getTrackingUrl = (orderCode: string) => {
    return `${originUrl}/track/${orderCode}`;
  };

  const buildCustomerWhatsAppUrl = (order: OrderRecord) => {
    const msg = generateCustomerOrderUpdateMessage({
      orderCode: order.orderCode || `#${order.id.slice(-6).toUpperCase()}`,
      customerName: order.customerName,
      status: order.status,
      distanceKm: order.distanceKm,
      deliveryCharge: order.deliveryCharge,
      totalAmount: order.totalAmount,
      trackingUrl: getTrackingUrl(order.orderCode || order.id),
      deliveryBoyName: order.deliveryBoy?.name,
      deliveryBoyPhone: order.deliveryBoy?.phone,
    });
    return generateWhatsAppLink(order.customerPhone, msg);
  };

  const handleUpdateOrder = async (
    orderId: string,
    patch: Record<string, unknown>
  ) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveOverride = async (orderId: string) => {
    const num = parseFloat(overrideValue);
    if (isNaN(num) || num < 0) return;
    await handleUpdateOrder(orderId, { overrideDeliveryCharge: num });
    setOverrideOrderId(null);
    setOverrideValue('');
  };

  const handleDelete = async (orderId: string) => {
    if (!confirm('Delete this order permanently?')) return;
    setDeletingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, { method: 'DELETE' });
      if (res.ok) {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddVariantToNewOrder = (variantId: string) => {
    if (!variantId) return;
    for (const p of availableProducts) {
      const v = p.variants.find((item) => item.id === variantId);
      if (v) {
        setNewItems((prev) => {
          const idx = prev.findIndex((i) => i.variantId === v.id);
          if (idx > -1) {
            const copy = [...prev];
            copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
            return copy;
          }
          return [
            ...prev,
            {
              variantId: v.id,
              productName: p.name,
              packSize: v.packSize,
              unitPrice: v.price,
              quantity: 1,
            },
          ];
        });
        break;
      }
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newItems.length === 0) {
      alert('Please add at least one product item.');
      return;
    }
    setCreating(true);
    try {
      const payload: Record<string, unknown> = {
        customerName: newName.trim(),
        customerPhone: newPhone.trim(),
        address: newAddress.trim(),
        notes: newNotes.trim() || undefined,
        deliveryBoyId: newBoyId || undefined,
        items: newItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      };
      if (newOverrideCharge.trim() !== '' && !isNaN(Number(newOverrideCharge))) {
        payload.overrideDeliveryCharge = Number(newOverrideCharge);
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create order');

      setOrders((prev) => [data.order, ...prev]);
      setJustCreatedOrder(data.order);
      setIsCreateOpen(false);
      setNewName('');
      setNewPhone('');
      setNewAddress('');
      setNewNotes('');
      setNewBoyId('');
      setNewOverrideCharge('');
      setNewItems([]);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to create order');
    } finally {
      setCreating(false);
    }
  };

  const handleTestEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testAddress.trim()) return;
    setTestingEstimate(true);
    try {
      const res = await fetch('/api/delivery/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: testAddress.trim(),
          phone: testPhone.trim(),
        }),
      });
      if (res.ok) {
        setTestResult(await res.json());
      }
    } finally {
      setTestingEstimate(false);
    }
  };

  const paymentSummary = orders.reduce(
    (acc, o) => {
      if (o.status === 'Cancelled') return acc;
      if (o.paymentStatus === 'PAID') {
        acc.confirmedPaidTotal += o.totalAmount;
        acc.confirmedPaidCount += 1;
      } else if (o.paymentStatus === 'VERIFICATION_PENDING') {
        acc.verificationPendingTotal += o.totalAmount;
        acc.verificationPendingCount += 1;
      } else if (o.paymentMethod === 'COD') {
        acc.codPendingTotal += o.totalAmount;
        acc.codPendingCount += 1;
      } else if (o.paymentMethod === 'UPI') {
        acc.upiPendingTotal += o.totalAmount;
        acc.upiPendingCount += 1;
      }
      return acc;
    },
    {
      confirmedPaidTotal: 0,
      confirmedPaidCount: 0,
      verificationPendingTotal: 0,
      verificationPendingCount: 0,
      codPendingTotal: 0,
      codPendingCount: 0,
      upiPendingTotal: 0,
      upiPendingCount: 0,
    }
  );

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (paymentMethodFilter !== 'all' && (o.paymentMethod || 'COD') !== paymentMethodFilter) {
      return false;
    }
    if (paymentStatusFilter !== 'all' && (o.paymentStatus || 'PENDING') !== paymentStatusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (o.orderCode || '').toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q) ||
        o.address.toLowerCase().includes(q) ||
        (o.upiTransactionRef || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-xl font-black text-slate-900">
            Orders &amp; Delivery Tracking ({shopName})
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Create accepted WhatsApp orders, assign delivery boys, override delivery charges, and send 1-tap tracking links.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Order</span>
        </button>
      </div>

      {/* Just Created Order 1-Tap WhatsApp Alert */}
      {justCreatedOrder && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-extrabold text-emerald-900 text-sm">
              Order {justCreatedOrder.orderCode} created for {justCreatedOrder.customerName}
            </p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Tracking link: /track/{justCreatedOrder.orderCode} • Total: {formatINR(justCreatedOrder.totalAmount)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={buildCustomerWhatsAppUrl(justCreatedOrder)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E9E5B] text-white font-bold text-xs shadow-xs"
            >
              <MessageCircle className="w-4 h-4 fill-white" />
              <span>Send Tracking to Customer on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => setJustCreatedOrder(null)}
              className="p-2 text-emerald-700 hover:bg-emerald-100 rounded-lg cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Payment Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setPaymentMethodFilter('all');
            setPaymentStatusFilter('PAID');
          }}
          className="text-left bg-emerald-50 border border-emerald-200 rounded-2xl p-4 cursor-pointer hover:border-emerald-300 transition-colors"
        >
          <span className="text-[11px] font-bold uppercase text-emerald-700 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Confirmed Paid</span>
          </span>
          <p className="text-xl font-black text-emerald-900 mt-1">
            {formatINR(paymentSummary.confirmedPaidTotal)}
          </p>
          <span className="text-[11px] font-semibold text-emerald-700">
            {paymentSummary.confirmedPaidCount} orders verified
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPaymentMethodFilter('UPI');
            setPaymentStatusFilter('VERIFICATION_PENDING');
          }}
          className={`text-left rounded-2xl p-4 border cursor-pointer transition-colors ${
            paymentSummary.verificationPendingCount > 0
              ? 'bg-amber-50 border-amber-300 hover:border-amber-400'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[11px] font-bold uppercase text-amber-800 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>UPI Verify Queue</span>
          </span>
          <p className="text-xl font-black text-amber-950 mt-1">
            {formatINR(paymentSummary.verificationPendingTotal)}
          </p>
          <span className="text-[11px] font-semibold text-amber-800">
            {paymentSummary.verificationPendingCount} waiting review
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPaymentMethodFilter('COD');
            setPaymentStatusFilter('PENDING');
          }}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 cursor-pointer hover:border-slate-300 transition-colors"
        >
          <span className="text-[11px] font-bold uppercase text-[#1E5FA8] flex items-center gap-1">
            <Banknote className="w-3.5 h-3.5" />
            <span>COD Cash Pending</span>
          </span>
          <p className="text-xl font-black text-slate-900 mt-1">
            {formatINR(paymentSummary.codPendingTotal)}
          </p>
          <span className="text-[11px] font-semibold text-slate-600">
            {paymentSummary.codPendingCount} awaiting collection
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPaymentMethodFilter('all');
            setPaymentStatusFilter('all');
            setStatusFilter('all');
          }}
          className="text-left bg-slate-50 border border-slate-200 rounded-2xl p-4 cursor-pointer hover:border-slate-300 transition-colors"
        >
          <span className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1">
            <QrCode className="w-3.5 h-3.5" />
            <span>UPI Unconfirmed</span>
          </span>
          <p className="text-xl font-black text-slate-900 mt-1">
            {formatINR(paymentSummary.upiPendingTotal)}
          </p>
          <span className="text-[11px] font-semibold text-slate-600">
            {paymentSummary.upiPendingCount} awaiting UTR (Show All)
          </span>
        </button>
      </div>

      {/* Estimated Delivery Charge Tester */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Calculator className="w-4 h-4 text-[#1E5FA8]" />
          <span>Estimated Delivery Charge Tester</span>
        </div>
        <form onSubmit={handleTestEstimate} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            required
            value={testAddress}
            onChange={(e) => setTestAddress(e.target.value)}
            placeholder="Enter customer village or full address..."
            className="sm:col-span-6 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
          <input
            type="tel"
            maxLength={10}
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="Customer phone (optional, checks 1st order)"
            className="sm:col-span-4 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
          <button
            type="submit"
            disabled={testingEstimate}
            className="sm:col-span-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
          >
            {testingEstimate ? 'Checking...' : 'Check Price'}
          </button>
        </form>
        {testResult && (
          <div className="p-3 rounded-xl bg-[#FFF8E7] border border-amber-200 text-xs flex flex-wrap gap-4 font-semibold text-slate-800">
            <span>
              Distance:{' '}
              <strong>
                {testResult.distanceKm !== null
                  ? `${testResult.distanceKm.toFixed(1)} km`
                  : 'Unavailable (check GOOGLE_MAPS_API_KEY)'}
              </strong>
            </span>
            <span>
              Customer:{' '}
              <strong>{testResult.isFirstOrder ? 'First Order' : 'Repeat Customer'}</strong>
            </span>
            <span>
              Estimated Charge:{' '}
              <strong className="text-[#1E5FA8]">
                {testResult.deliveryCharge !== null
                  ? testResult.deliveryCharge === 0
                    ? 'FREE'
                    : formatINR(testResult.deliveryCharge)
                  : testResult.reasonKey === 'cart.beyondMaxRange'
                  ? 'Beyond max range (Call shop)'
                  : 'Confirm on WhatsApp'}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="relative lg:col-span-5">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search VMC-1024, customer, phone, address, UTR..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <select
          value={paymentMethodFilter}
          onChange={(e) => setPaymentMethodFilter(e.target.value)}
          aria-label="Filter by payment method"
          className="lg:col-span-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
        >
          <option value="all">All Methods</option>
          <option value="COD">COD Only</option>
          <option value="UPI">UPI Only</option>
        </select>
        <select
          value={paymentStatusFilter}
          onChange={(e) => setPaymentStatusFilter(e.target.value)}
          aria-label="Filter by payment status"
          className="lg:col-span-3 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
        >
          <option value="all">All Payment Statuses</option>
          <option value="VERIFICATION_PENDING">UPI Verification Pending</option>
          <option value="PENDING">Pending / Unpaid</option>
          <option value="PAID">Paid (Verified)</option>
          <option value="FAILED">Rejected / Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by order status"
          className="lg:col-span-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
        >
          <option value="all">All Order Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            No matching orders found.
          </div>
        ) : (
          filteredOrders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-black text-base text-[#1E5FA8]">
                    {order.orderCode || `#${order.id.slice(-6).toUpperCase()}`}
                  </span>
                  {order.isFirstOrder && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                      1st Order
                    </span>
                  )}
                  {order.deliveryChargeOverridden && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200">
                      Charge Overridden
                    </span>
                  )}
                  <span className="text-xs text-slate-500">{formatDate(order.createdAt)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={order.paymentStatus || 'PENDING'}
                    disabled={updatingId === order.id}
                    onChange={(e) =>
                      handleUpdateOrder(order.id, { paymentStatus: e.target.value })
                    }
                    aria-label="Payment Status"
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                      order.paymentStatus === 'PAID'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : order.paymentStatus === 'VERIFICATION_PENDING'
                        ? 'bg-amber-100 border-amber-300 text-amber-900'
                        : order.paymentStatus === 'FAILED'
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <option value="PENDING">{order.paymentMethod || 'COD'} · Unpaid</option>
                    <option value="VERIFICATION_PENDING">
                      {order.paymentMethod || 'UPI'} · Verification Pending
                    </option>
                    <option value="PAID">{order.paymentMethod || 'COD'} · Paid</option>
                    <option value="FAILED">{order.paymentMethod || 'UPI'} · Rejected</option>
                    <option value="REFUNDED">{order.paymentMethod || 'UPI'} · Refunded</option>
                  </select>

                  <select
                    value={order.status}
                    disabled={updatingId === order.id}
                    onChange={(e) =>
                      handleUpdateOrder(order.id, { status: e.target.value })
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={deletingId === order.id}
                    onClick={() => handleDelete(order.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Delete order"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="font-extrabold text-slate-900">{order.customerName}</p>
                  <p className="text-xs text-slate-600 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <a href={`tel:${order.customerPhone}`} className="hover:underline">
                      {order.customerPhone}
                    </a>
                  </p>
                  <p className="text-xs text-slate-600 flex items-start gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{order.address}</span>
                  </p>
                  {order.landmark && (
                    <p className="text-[11px] text-slate-500">Landmark: {order.landmark}</p>
                  )}
                  {order.preferredTime && (
                    <p className="text-[11px] text-[#1E5FA8] font-semibold">Slot: {order.preferredTime}</p>
                  )}
                  {order.failureReason && (
                    <p className="text-[11px] text-rose-700 font-bold">
                      Failure / Reject Reason: {order.failureReason}
                    </p>
                  )}
                </div>

                <div className="space-y-1 text-xs">
                  <p className="font-bold text-slate-500 uppercase">Items</p>
                  {order.items.map((it) => (
                    <p key={it.id} className="text-slate-800 font-medium">
                      • {it.productName} ({it.packSize}) × {it.quantity} ={' '}
                      {formatINR(it.totalPrice)}
                    </p>
                  ))}
                </div>

                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Distance / ETA:</span>
                    <span className="font-bold">
                      {typeof order.distanceKm === 'number'
                        ? `${order.distanceKm.toFixed(1)} km${order.estimatedMinutes ? ` (~${order.estimatedMinutes}m)` : ''}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Delivery Charge:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold">
                        {order.deliveryCharge === 0
                          ? 'Free'
                          : formatINR(order.deliveryCharge)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideOrderId(order.id);
                          setOverrideValue(String(order.deliveryCharge));
                        }}
                        className="text-[#1E5FA8] hover:underline cursor-pointer"
                        title="Override delivery charge"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {overrideOrderId === order.id && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="number"
                        min={0}
                        value={overrideValue}
                        onChange={(e) => setOverrideValue(e.target.value)}
                        className="w-20 px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveOverride(order.id)}
                        className="px-2.5 py-1 rounded bg-[#1E5FA8] text-white font-bold text-xs cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setOverrideOrderId(null)}
                        className="px-2 py-1 rounded bg-slate-200 text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                  <div className="flex justify-between pt-1.5 border-t border-slate-200 font-black text-sm text-[#1E5FA8]">
                    <span>Total:</span>
                    <span>{formatINR(order.totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Payment Verification Box for UPI / Verified Orders */}
              {(order.paymentMethod === 'UPI' ||
                order.upiTransactionRef ||
                order.paymentScreenshotUrl ||
                order.paymentVerifiedBy) && (
                <div
                  className={`rounded-2xl border p-3.5 text-xs space-y-2.5 ${
                    order.paymentStatus === 'VERIFICATION_PENDING'
                      ? 'bg-amber-50/90 border-amber-300'
                      : order.paymentStatus === 'PAID'
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        Payment: {order.paymentMethod || 'UPI'}
                      </span>
                      {order.upiTransactionRef ? (
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-mono font-bold text-[#1E5FA8]">
                          UTR: {order.upiTransactionRef}
                        </span>
                      ) : (
                        <span className="text-slate-500 italic">UTR not submitted yet</span>
                      )}
                      {order.paymentConfirmedAt && (
                        <span className="text-slate-500">
                          Submitted {formatDate(order.paymentConfirmedAt)}
                        </span>
                      )}
                    </div>

                    {order.paymentVerifiedBy && (
                      <span className="text-[11px] font-bold text-slate-600">
                        Verified by {order.paymentVerifiedBy}
                        {order.paymentVerifiedAt
                          ? ` (${formatDate(order.paymentVerifiedAt)})`
                          : ''}
                      </span>
                    )}
                  </div>

                  {order.paymentScreenshotUrl && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewScreenshotUrl(order.paymentScreenshotUrl || null)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-[#1E5FA8] hover:bg-slate-50 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Customer Payment Screenshot</span>
                      </button>
                    </div>
                  )}

                  {order.paymentVerificationNotes && (
                    <p className="text-slate-700 font-medium">
                      Note: {order.paymentVerificationNotes}
                    </p>
                  )}

                  {order.paymentStatus !== 'PAID' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={verifyNotesById[order.id] ?? ''}
                        onChange={(e) =>
                          setVerifyNotesById((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        placeholder="Verification note (optional, e.g. Bank SMS matched)"
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() =>
                          handleUpdateOrder(order.id, {
                            paymentStatus: 'PAID',
                            paymentVerificationNotes: verifyNotesById[order.id] || '',
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify &amp; Mark Paid</span>
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() =>
                          handleUpdateOrder(order.id, {
                            paymentStatus: 'FAILED',
                            paymentVerificationNotes:
                              verifyNotesById[order.id] ||
                              'Payment not received in shop account',
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject Payment</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Delivery Boy Assignment + 1-Tap Customer WhatsApp Update */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#1E5FA8]" />
                  <select
                    value={order.deliveryBoyId || ''}
                    disabled={updatingId === order.id}
                    onChange={(e) =>
                      handleUpdateOrder(order.id, {
                        deliveryBoyId: e.target.value || null,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                  >
                    <option value="">Unassigned (Select Delivery Boy)</option>
                    {deliveryBoys.map((boy) => (
                      <option key={boy.id} value={boy.id}>
                        {boy.name} ({boy.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/track/${order.orderCode || order.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                  >
                    View Track Page
                  </a>
                  <a
                    href={buildCustomerWhatsAppUrl(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E9E5B] hover:bg-[#237D47] text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4 fill-white" />
                    <span>Send Customer WhatsApp ({order.status})</span>
                  </a>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Order Modal */}
      {previewScreenshotUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75"
          onClick={() => setPreviewScreenshotUrl(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">
                Customer Payment Screenshot
              </span>
              <button
                type="button"
                onClick={() => setPreviewScreenshotUrl(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewScreenshotUrl}
              alt="Customer uploaded UPI payment proof"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-100"
            />
          </div>
        </div>
      )}

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                Create Order from WhatsApp
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Customer Name *"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
              <input
                type="tel"
                required
                maxLength={10}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Customer 10-digit Phone *"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
              <textarea
                rows={2}
                required
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Delivery Address *"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Add Product Item
                </label>
                <select
                  value=""
                  onChange={(e) => handleAddVariantToNewOrder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <option value="">-- Select item &amp; pack size --</option>
                  {availableProducts.flatMap((p) =>
                    p.variants
                      .filter((v) => v.price > 0)
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {p.name} — {v.packSize} ({formatINR(v.price)})
                        </option>
                      ))
                  )}
                </select>
              </div>

              {newItems.length > 0 && (
                <div className="bg-slate-50 rounded-xl p-3 space-y-2 border border-slate-200 text-xs">
                  {newItems.map((it, idx) => (
                    <div key={it.variantId} className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {it.productName} ({it.packSize})
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={it.quantity}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                            const copy = [...newItems];
                            copy[idx] = { ...copy[idx], quantity: val };
                            setNewItems(copy);
                          }}
                          className="w-14 px-2 py-1 rounded border border-slate-300 bg-white text-center"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewItems(newItems.filter((x) => x.variantId !== it.variantId))
                          }
                          className="text-rose-600 font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={newBoyId}
                  onChange={(e) => setNewBoyId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <option value="">Assign Delivery Boy (optional)</option>
                  {deliveryBoys.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min={0}
                  value={newOverrideCharge}
                  onChange={(e) => setNewOverrideCharge(e.target.value)}
                  placeholder="Override Delivery ₹ (optional)"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>

              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {creating ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Creating Order...
                  </span>
                ) : (
                  'Create Order & Generate Tracking Link'
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

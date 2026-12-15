'use client';

import React, { useState } from 'react';
import {
  QrCode,
  CheckCircle2,
  Clock,
  AlertCircle,
  Maximize2,
  Download,
  Copy,
  Check,
  Upload,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatINR } from '@/lib/utils';

export interface UpiConfirmedPayload {
  orderCode: string;
  paymentStatus: string;
  upiTransactionRef: string;
  paymentScreenshotUrl?: string | null;
  paymentConfirmedAt?: string | null;
}

interface UpiPaymentBoxProps {
  qrImageUrl: string;
  recipientName: string;
  upiId?: string;
  amount: number;
  orderCode?: string;
  customerPhone?: string;
  paymentStatus?: string;
  existingUtr?: string | null;
  verificationNotes?: string | null;
  headingText?: string;
  totalLabelText?: string;
  submitLabelText?: string;
  onConfirmed?: (result: UpiConfirmedPayload) => void;
}

export default function UpiPaymentBox({
  qrImageUrl,
  recipientName,
  upiId,
  amount,
  orderCode,
  customerPhone,
  paymentStatus = 'PENDING',
  existingUtr,
  verificationNotes,
  headingText = 'Scan & Pay via UPI',
  totalLabelText = 'TOTAL AMOUNT TO PAY',
  submitLabelText = 'Submit Payment Confirmation',
  onConfirmed,
}: UpiPaymentBoxProps) {
  const safeQrSrc = qrImageUrl?.trim() || '/images/shop-upi-qr.jpg';

  const [enlarged, setEnlarged] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [utr, setUtr] = useState(existingUtr || '');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [localStatus, setLocalStatus] = useState(paymentStatus);
  const [submittedUtr, setSubmittedUtr] = useState(existingUtr || '');

  const currentStatus =
    localStatus && localStatus !== paymentStatus && paymentStatus === 'PENDING'
      ? localStatus
      : paymentStatus || localStatus;

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmitUpiConfirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderCode) return;

    setErrorMsg('');
    const cleanUtr = utr.trim().replace(/\s+/g, '');
    if (cleanUtr.length < 6 || !/^[a-zA-Z0-9_-]+$/.test(cleanUtr)) {
      setErrorMsg('Please enter a valid 6–40 character UPI Transaction Reference / UTR number.');
      return;
    }
    if (!confirmedCheck) {
      setErrorMsg('Please check the confirmation box confirming you completed the UPI payment.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('orderCode', orderCode);
      if (customerPhone) formData.append('customerPhone', customerPhone);
      formData.append('upiTransactionRef', cleanUtr);
      formData.append('confirmed', 'true');
      if (screenshotFile) {
        formData.append('screenshot', screenshotFile);
      }

      const res = await fetch('/api/orders/confirm-payment', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit payment confirmation.');
      }

      setLocalStatus(data.order?.paymentStatus || 'VERIFICATION_PENDING');
      setSubmittedUtr(data.order?.upiTransactionRef || cleanUtr);
      if (onConfirmed && data.order) {
        onConfirmed(data.order);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-[#1E5FA8]/25 bg-[#F4F8FD] p-4 sm:p-5 space-y-4 text-left">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#1E5FA8] text-white flex items-center justify-center shrink-0">
            <QrCode className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#1E5FA8]">
              {headingText}
            </h3>
            <p className="text-xs font-semibold text-[#1F2933]/75">
              Payee: <strong className="text-[#1F2933]">{recipientName}</strong>
            </p>
          </div>
        </div>

        {orderCode && (
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
              currentStatus === 'PAID'
                ? 'bg-[#E9F7EF] text-[#218048] border-[#2E9E5B]/30'
                : currentStatus === 'VERIFICATION_PENDING'
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : currentStatus === 'FAILED'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-white text-[#1E5FA8] border-[#1E5FA8]/25'
            }`}
          >
            {currentStatus === 'VERIFICATION_PENDING'
              ? 'Verification Pending'
              : currentStatus === 'PAID'
              ? 'Payment Verified (Paid)'
              : currentStatus === 'FAILED'
              ? 'Payment Rejected'
              : 'Payment Pending'}
          </span>
        )}
      </div>

      {/* Dynamic Total Amount Banner */}
      <div className="rounded-xl bg-white border border-[#1E5FA8]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <span className="text-xs font-extrabold tracking-wide uppercase text-[#1E5FA8]">
          {totalLabelText}:
        </span>
        <span className="text-xl sm:text-2xl font-black text-[#1F2933]">
          {formatINR(amount)}
        </span>
      </div>

      {/* Exact Shop UPI QR Image Display (preserved original colors & ratio) */}
      {currentStatus !== 'PAID' && (
        <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="w-48 h-48 sm:w-52 sm:h-52 rounded-xl overflow-hidden bg-black border border-slate-900 flex items-center justify-center p-1.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeQrSrc}
                alt={`UPI QR code for ${recipientName}`}
                className="w-full h-full object-contain select-none"
              />
            </div>

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => setEnlarged(true)}
                className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#1F2933] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Enlarge QR</span>
              </button>
              <a
                href={safeQrSrc}
                download="vani-milk-center-upi-qr.jpg"
                className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAF2FB] hover:bg-[#dce9f8] text-xs font-bold text-[#1E5FA8]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save QR</span>
              </a>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 text-xs text-[#1F2933]/85">
            {upiId && (
              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <span className="font-mono font-bold text-[#1F2933] truncate">
                  UPI ID: {upiId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-[#1E5FA8] cursor-pointer shrink-0"
                >
                  {copiedId ? (
                    <>
                      <Check className="w-3 h-3 text-[#2E9E5B]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <p className="font-semibold text-[#1F2933] leading-relaxed">
              Scan the QR code using any UPI app and pay the exact order amount directly to our shop.
              After completing payment, submit your order payment confirmation.
            </p>

            <ol className="list-decimal list-inside space-y-1 text-[11px] sm:text-xs text-[#1F2933]/80">
              <li>Open Google Pay, PhonePe, Paytm, BHIM, or any UPI app.</li>
              <li>Scan the shop&apos;s displayed QR code above.</li>
              <li>Verify recipient name: <strong>{recipientName}</strong>.</li>
              <li>Pay the exact order amount: <strong>{formatINR(amount)}</strong>.</li>
              <li>Complete the UPI transaction &amp; note the 12-digit UTR / Ref ID.</li>
              <li>Return here and submit your confirmation details below.</li>
            </ol>
          </div>
        </div>
      )}

      {/* Confirmation Status or Submission Form (rendered when order exists) */}
      {orderCode && (
        <>
          {currentStatus === 'PAID' ? (
            <div className="rounded-xl bg-[#E9F7EF] border border-[#2E9E5B]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#165c33]">
              <ShieldCheck className="w-5 h-5 text-[#2E9E5B] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-extrabold">UPI Payment Verified &amp; Confirmed</p>
                {submittedUtr && (
                  <p className="font-mono mt-0.5">UTR / Ref: {submittedUtr}</p>
                )}
              </div>
            </div>
          ) : currentStatus === 'VERIFICATION_PENDING' ? (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-2.5 text-xs text-amber-950">
              <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-extrabold text-sm">
                  Payment Confirmation Submitted — Verification Pending
                </p>
                {submittedUtr && (
                  <p className="font-mono font-bold">
                    Submitted UTR / Reference: {submittedUtr}
                  </p>
                )}
                <p className="text-amber-900">
                  Thank you! Our shop owner will verify the UPI receipt in our bank account and update your order payment status to Paid.
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitUpiConfirmation}
              className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold text-[#1E5FA8] uppercase">
                  UPI Payment Confirmation Form
                </span>
                <span className="text-[11px] font-mono font-bold text-[#1F2933]/75">
                  {orderCode} · {formatINR(amount)} · UPI
                </span>
              </div>

              {currentStatus === 'FAILED' && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-bold">Previous confirmation could not be verified.</p>
                    {verificationNotes && <p className="mt-0.5">{verificationNotes}</p>}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                <div>
                  <span className="text-[#1F2933]/60 block text-[11px]">Order ID</span>
                  <strong className="font-mono text-[#1F2933]">{orderCode}</strong>
                </div>
                <div>
                  <span className="text-[#1F2933]/60 block text-[11px]">Amount Paid</span>
                  <strong className="text-[#1E5FA8]">{formatINR(amount)}</strong>
                </div>
                <div>
                  <span className="text-[#1F2933]/60 block text-[11px]">Payment Method</span>
                  <strong className="text-[#1F2933]">UPI QR</strong>
                </div>
              </div>

              <div>
                <label
                  htmlFor={`upi-utr-${orderCode}`}
                  className="block text-xs font-bold text-[#1F2933] mb-1"
                >
                  UPI Transaction Reference / UTR Number *
                </label>
                <input
                  id={`upi-utr-${orderCode}`}
                  type="text"
                  required
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 435128904512 (12-digit UTR)"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-[#1F2933]"
                />
              </div>

              <div>
                <label
                  htmlFor={`upi-screenshot-${orderCode}`}
                  className="block text-xs font-bold text-[#1F2933] mb-1"
                >
                  Payment Screenshot (Optional)
                </label>
                <label
                  htmlFor={`upi-screenshot-${orderCode}`}
                  className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs font-semibold text-[#1F2933]/80 cursor-pointer hover:bg-slate-100"
                >
                  <Upload className="w-4 h-4 text-[#1E5FA8] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {screenshotFile
                      ? `${screenshotFile.name} (${Math.round(screenshotFile.size / 1024)} KB)`
                      : 'Upload PhonePe / GPay screenshot (JPG, PNG, WEBP)'}
                  </span>
                </label>
                <input
                  id={`upi-screenshot-${orderCode}`}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs font-semibold text-[#1F2933] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={confirmedCheck}
                  onChange={(e) => setConfirmedCheck(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-[#2E9E5B]"
                />
                <span>
                  I confirm that I have completed the UPI payment for this order.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{submitLabelText}</span>
              </button>
            </form>
          )}
        </>
      )}

      {/* Enlarged QR Modal */}
      {enlarged && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged Shop UPI QR Code"
          onClick={() => setEnlarged(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full p-5 space-y-4 text-center relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setEnlarged(false)}
              aria-label="Close QR preview"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#1F2933] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h4 className="text-base font-extrabold text-[#1E5FA8]">{headingText}</h4>
              <p className="text-xs font-bold text-[#1F2933]/75">{recipientName}</p>
            </div>
            <div className="bg-black rounded-2xl p-3 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeQrSrc}
                alt={`Enlarged UPI QR code for ${recipientName}`}
                className="w-full max-w-[280px] aspect-square object-contain"
              />
            </div>
            <div className="rounded-xl bg-[#FFF8E7] border border-amber-200 py-2 px-3">
              <span className="text-xs font-bold text-[#1E5FA8] block">{totalLabelText}</span>
              <span className="text-xl font-black text-[#1F2933]">{formatINR(amount)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

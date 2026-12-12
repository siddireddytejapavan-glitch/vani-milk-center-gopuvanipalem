import React from 'react';
import Link from 'next/link';
import { WifiOff, Phone, RefreshCw } from 'lucide-react';

export const metadata = {
  title: 'Offline | Vani Milk Center',
  robots: { index: false, follow: false },
};

export default function OfflineFallbackPage() {
  return (
    <div className="min-h-screen bg-[#FFF8E7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-3xl border border-amber-200 p-8 text-center space-y-5 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center mx-auto">
          <WifiOff className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-[#1E5FA8]">
            You are currently offline
          </h1>
          <p className="text-sm text-[#1F2933]/80">
            Please check your mobile data or Wi-Fi connection to place an online order or view live prices. You can still call the shop directly.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <a
            href="tel:7995597719"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E9E5B] text-white font-bold text-sm"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            <span>Call Shop: 7995597719</span>
          </a>
          <Link
            href="/"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] font-bold text-sm"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Try Reconnecting</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Phone, Home } from 'lucide-react';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Route error boundary caught:', error);
    }
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-[#FFF8E7]/50 px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl border border-amber-200 p-8 text-center shadow-sm space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-extrabold text-[#1F2933]">
            Something went wrong
          </h2>
          <p className="text-sm text-[#1F2933]/75">
            A temporary network or loading error occurred. Your saved cart is safe—please try again or call the shop.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Try Again</span>
          </button>
          <a
            href="tel:7995597719"
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-sm"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            <span>Call 7995597719</span>
          </a>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E5FA8] hover:underline"
        >
          <Home className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
      </div>
    </div>
  );
}

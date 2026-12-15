'use client';

import React from 'react';
import { AlertTriangle, RefreshCw, Phone } from 'lucide-react';

export default function GlobalErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FFF8E7] text-[#1F2933] flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl border border-amber-200 p-8 text-center shadow-sm space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold text-[#1E5FA8]">
              Vani Milk Center — Temporary Error
            </h1>
            <p className="text-sm text-[#1F2933]/80">
              Please reload the page or call the shop directly at 7995597719.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E5FA8] text-white font-bold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Application</span>
            </button>
            <a
              href="tel:7995597719"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E9E5B] text-white font-bold text-sm"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              <span>Call Shop: 7995597719</span>
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}

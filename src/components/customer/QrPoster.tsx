'use client';

import React from 'react';
import Link from 'next/link';
import { Printer, ArrowLeft, Phone, MapPin } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useShopSettings } from '@/context/ShopSettingsContext';

export default function QrPoster({
  qrSvgMarkup,
  siteUrl,
}: {
  qrSvgMarkup: string;
  siteUrl: string;
}) {
  const { t } = useLanguage();
  const { settings } = useShopSettings();

  return (
    <div className="min-h-screen bg-[#FFF8E7] py-8 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="no-print flex items-center justify-between gap-3">
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-amber-200 text-sm font-bold text-[#1E5FA8]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t('common.backHome')}</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white text-sm font-bold shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>{t('qr.printBtn')}</span>
          </button>
        </div>

        <div className="bg-white rounded-3xl border-2 border-[#1E5FA8] p-8 sm:p-10 text-center shadow-lg space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8]">
              {t('brand.fullName')}
            </h1>
            <p className="text-base font-bold text-[#2E9E5B]">
              {t('brand.tagline')}
            </p>
          </div>

          <div
            className="mx-auto w-64 h-64 p-4 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: qrSvgMarkup }}
            aria-label={t('qr.title')}
          />

          <div className="space-y-2">
            <p className="text-base font-extrabold text-[#1F2933]">
              {t('qr.title')}
            </p>
            <p className="text-sm text-[#1F2933]/80 max-w-md mx-auto">
              {t('qr.subtitle')}
            </p>
            <p className="text-xs font-mono text-[#1E5FA8] break-all pt-1">
              {siteUrl}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-center gap-4 text-sm font-bold text-[#1F2933]">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-[#1E5FA8]" aria-hidden="true" />
              {settings.phone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#2E9E5B]" aria-hidden="true" />
              {t('brand.place')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

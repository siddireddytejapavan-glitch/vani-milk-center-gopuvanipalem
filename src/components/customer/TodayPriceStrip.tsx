'use client';

import React, { useEffect, useState } from 'react';
import { Clock, IndianRupee } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { getShopOpenStatusIST } from '@/lib/hours';

export default function TodayPriceStrip() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();

  const [openStatus, setOpenStatus] = useState(() =>
    getShopOpenStatusIST(settings.openHour ?? 5, settings.closeHour ?? 22)
  );

  useEffect(() => {
    const update = () =>
      setOpenStatus(getShopOpenStatusIST(settings.openHour ?? 5, settings.closeHour ?? 22));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [settings.openHour, settings.closeHour]);

  return (
    <section
      aria-label={t('strip.todayRates')}
      className="bg-[#FFF8E7] border-b border-amber-200/80 py-3"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
        {/* Today's Milk & Curd Prices */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#1E5FA8]">
            <IndianRupee className="w-4 h-4" aria-hidden="true" />
            <span>{t('strip.todayRates')}</span>
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-200 text-xs sm:text-sm font-bold text-[#1F2933] shadow-2xs">
              <span>{t('strip.milkRate')}:</span>
              <span className="text-[#1E5FA8] font-extrabold">
                ₹{settings.todayMilkPrice ?? 70}/{t('strip.perLitre')}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-200 text-xs sm:text-sm font-bold text-[#1F2933] shadow-2xs">
              <span>{t('strip.curdRate')}:</span>
              <span className="text-[#1E5FA8] font-extrabold">
                ₹{settings.todayCurdPrice ?? 70}/{t('strip.perKg')}
              </span>
            </span>
          </div>
        </div>

        {/* Live Open Now / Closed Badge + Single Hours Notice */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold border ${
              openStatus.isOpen
                ? 'bg-[#E9F7EF] text-[#237D47] border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                openStatus.isOpen ? 'bg-[#2E9E5B] animate-pulse' : 'bg-rose-500'
              }`}
              aria-hidden="true"
            />
            <span>
              {openStatus.isOpen ? t('status.openNow') : t('status.closedOpensAt')}
            </span>
          </span>

          <span className="inline-flex items-center gap-1 text-xs text-[#1F2933]/80 font-medium">
            <Clock className="w-3.5 h-3.5 text-[#1E5FA8]" aria-hidden="true" />
            <span>{settings.openingHours || t('status.hoursShort')}</span>
          </span>
        </div>
      </div>
    </section>
  );
}

'use client';

import React from 'react';
import { Phone, MessageCircle, Navigation } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';

export default function MobileBottomBar() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();

  const cleanPhone = settings.phone.replace(/\s+/g, '');
  const whatsAppLink = generateEnquiryWhatsAppLink(settings.whatsappNumber);
  const directionsUrl =
    settings.googleMapsUrl ||
    `https://www.google.com/maps/dir/?api=1&destination=${settings.shopLat},${settings.shopLng}`;

  return (
    <nav
      aria-label="Quick contact actions"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-2 py-2"
    >
      <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
        <a
          href={`tel:${cleanPhone}`}
          className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-xl bg-[#1E5FA8] text-white font-bold text-sm shadow-xs active:scale-95 transition-transform"
        >
          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('common.call')}</span>
        </a>

        <a
          href={whatsAppLink}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-xl bg-[#218048] text-white font-bold text-sm shadow-xs active:scale-95 transition-transform"
        >
          <MessageCircle className="w-4 h-4 fill-white shrink-0" aria-hidden="true" />
          <span>{t('common.whatsapp')}</span>
        </a>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-xl bg-[#FFF8E7] text-[#1F2933] border border-amber-300 font-bold text-sm shadow-xs active:scale-95 transition-transform"
        >
          <Navigation className="w-4 h-4 text-[#1E5FA8] shrink-0" aria-hidden="true" />
          <span>{t('common.directions')}</span>
        </a>
      </div>
    </nav>
  );
}

'use client';

import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';

export default function FloatingWhatsApp() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();
  const whatsAppLink = generateEnquiryWhatsAppLink(settings.whatsappNumber);

  return (
    <div className="hidden md:flex fixed bottom-6 right-6 z-40 items-center group">
      <a
        href={whatsAppLink}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('hero.whatsappBtn')}
        className="flex items-center gap-2 px-4 py-3 bg-[#2E9E5B] hover:bg-[#237D47] text-white rounded-full shadow-lg hover:shadow-xl transition-all font-bold text-sm"
      >
        <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
        <span>{t('common.whatsapp')}</span>
      </a>
    </div>
  );
}

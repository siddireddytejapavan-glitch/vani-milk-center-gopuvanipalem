'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { MessageCircle, Phone } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';
import WhyChooseUs from '@/components/customer/WhyChooseUs';

export default function AboutContent() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();
  const whatsAppLink = generateEnquiryWhatsAppLink(settings.whatsappNumber);
  const cleanPhone = settings.phone.replace(/\s+/g, '');

  return (
    <>
      <section className="py-10 sm:py-14 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFF8E7] text-[#1E5FA8] text-xs font-bold border border-amber-200">
              {t('about.badge')}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1E5FA8]">
              {t('about.title')}
            </h1>
            <p className="text-sm sm:text-base text-[#1F2933]/80 max-w-2xl mx-auto leading-relaxed">
              {t('about.lead')}
            </p>
          </div>

          <div className="bg-[#FFF8E7] rounded-3xl border border-amber-200 overflow-hidden grid grid-cols-1 md:grid-cols-2">
            <div className="relative aspect-[4/3] md:aspect-auto min-h-[260px]">
              <Image
                src="/images/vani-storefront.jpg"
                alt={t('hero.shopPhotoAlt')}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>

            <div className="p-6 sm:p-10 flex flex-col justify-center space-y-5">
              <h2 className="text-2xl font-extrabold text-[#1E5FA8]">
                {t('about.ctaTitle')}
              </h2>
              <p className="text-sm text-[#1F2933]/80 leading-relaxed">
                {t('hero.subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={whatsAppLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-sm"
                >
                  <MessageCircle className="w-4 h-4 fill-white" aria-hidden="true" />
                  <span>{t('hero.whatsappBtn')}</span>
                </a>

                <a
                  href={`tel:${cleanPhone}`}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>{t('common.call')}</span>
                </a>
              </div>

              <Link
                href="/products"
                className="text-sm font-bold text-[#1E5FA8] hover:underline"
              >
                {t('hero.viewProducts')} →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <WhyChooseUs />
    </>
  );
}

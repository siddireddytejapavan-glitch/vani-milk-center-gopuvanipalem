'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Phone, MessageCircle, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';
import HeroSplash3D from '@/components/customer/HeroSplash3D';

export default function Hero() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const whatsAppLink = generateEnquiryWhatsAppLink(settings.whatsappNumber);
  const cleanPhone = settings.phone.replace(/\s+/g, '');

  return (
    <section className="relative bg-white py-8 sm:py-14 border-b border-slate-100 overflow-hidden">
      <HeroSplash3D />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Text & Two Primary CTAs */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-5 text-center lg:text-left"
          >
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#1E5FA8] tracking-tight leading-tight">
              {t('hero.title')}
            </h1>

            <p className="text-base sm:text-lg text-[#1F2933]/85 leading-relaxed max-w-xl mx-auto lg:mx-0">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
              <a
                href={whatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#218048] hover:bg-[#1B6A3B] text-white font-bold text-base shadow-md transition-all active:scale-[0.98]"
              >
                <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
                <span>{t('hero.whatsappBtn')}</span>
              </a>

              <a
                href={`tel:${cleanPhone}`}
                className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-base shadow-md transition-all active:scale-[0.98]"
              >
                <Phone className="w-5 h-5" aria-hidden="true" />
                <span>
                  {t('hero.callBtn')} ({settings.phone})
                </span>
              </a>
            </div>

            <div className="pt-1">
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E5FA8] hover:underline py-2"
              >
                <span>{t('hero.viewProducts')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          {/* Real Shop Photo with subtle 3D card depth */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            whileHover={shouldReduceMotion ? undefined : { y: -4 }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-xl border-2 border-[#FFF8E7] aspect-[4/3] max-w-xl mx-auto bg-[#FFF8E7]">
              <Image
                src="/images/vani-storefront.jpg"
                alt={t('hero.shopPhotoAlt')}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
                priority
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

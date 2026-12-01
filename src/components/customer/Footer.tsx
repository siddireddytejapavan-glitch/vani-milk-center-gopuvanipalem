'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Phone, MessageCircle, MapPin, Clock, Navigation, QrCode } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';
import { getLocalizedProductCopy } from '@/lib/translations';

export default function Footer() {
  const { settings, menuProducts } = useShopSettings();
  const { language, t } = useLanguage();
  const currentYear = new Date().getFullYear();
  const whatsAppLink = generateEnquiryWhatsAppLink(settings.whatsappNumber);
  const cleanPhone = settings.phone.replace(/\s+/g, '');

  const directionsUrl =
    settings.googleMapsUrl ||
    `https://www.google.com/maps/dir/?api=1&destination=${settings.shopLat},${settings.shopLng}`;

  return (
    <footer className="bg-[#1F2933] text-slate-200 pt-12 pb-24 md:pb-10 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-700/70">
          {/* Col 1: Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                <Image
                  src={settings.logoUrl || '/images/shop-logo.svg'}
                  alt={t('brand.fullName')}
                  width={36}
                  height={36}
                  className="object-contain"
                />
              </div>
              <span className="font-extrabold text-white text-base leading-tight">
                {t('brand.fullName')}
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {t('brand.tagline')}
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-emerald-300 font-semibold">
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{settings.openingHours || t('status.hoursShort')}</span>
            </div>
          </div>

          {/* Col 2: Quick Links */}
          <div className="space-y-3">
            <h3 className="text-white font-bold text-xs uppercase tracking-wider">
              {t('footer.links')}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-white transition-colors">
                  {t('nav.products')}
                </Link>
              </li>
              <li>
                <Link href="/#functions" className="hover:text-white transition-colors">
                  {t('nav.functions')}
                </Link>
              </li>
              <li>
                <Link href="/#subscription" className="hover:text-white transition-colors">
                  {t('nav.subscription')}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  {t('nav.about')}
                </Link>
              </li>
              <li>
                <Link href="/qr" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('footer.qrLink')}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Real Product Menu from Catalogue */}
          <div className="space-y-3">
            <h3 className="text-white font-bold text-xs uppercase tracking-wider">
              {t('footer.menu')}
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              {menuProducts.slice(0, 7).map((prod) => {
                const localized = getLocalizedProductCopy(
                  { id: prod.id, name: prod.name, description: '', quality: '' },
                  language
                );
                return (
                  <li key={prod.id}>
                    <Link
                      href={
                        prod.categorySlug
                          ? `/products?category=${prod.categorySlug}`
                          : '/products'
                      }
                      className="hover:text-white transition-colors"
                    >
                      {localized.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Col 4: Contact & Directions */}
          <div className="space-y-3">
            <h3 className="text-white font-bold text-xs uppercase tracking-wider">
              {t('footer.contact')}
            </h3>
            <div className="space-y-2.5 text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-1" aria-hidden="true" />
                <span>{settings.landmark || settings.address}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <a href={`tel:${cleanPhone}`} className="hover:text-white font-semibold">
                  {settings.phone}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <a
                  href={whatsAppLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-300 font-semibold"
                >
                  {t('common.whatsapp')}
                </a>
              </div>
            </div>

            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300 hover:text-white pt-1"
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('map.directionsBtn')}</span>
            </a>
          </div>
        </div>

        <div className="pt-6 text-center sm:text-left text-xs text-slate-400">
          <p>
            © {currentYear} {t('footer.rights')}
          </p>
        </div>
      </div>
    </footer>
  );
}

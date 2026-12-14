'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Phone, MessageCircle, MapPin, Clock, Navigation } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateEnquiryWhatsAppLink } from '@/lib/whatsapp';

export default function ContactSection() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoadMap, setShouldLoadMap] = useState(false);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoadMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const whatsAppLink = generateEnquiryWhatsAppLink(settings.whatsappNumber);
  const cleanPhone = settings.phone.replace(/\s+/g, '');
  const lat = settings.shopLat ?? 16.4307;
  const lng = settings.shopLng ?? 81.1167;

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const mapEmbedUrl = `https://maps.google.com/maps?q=${lat},${lng}&t=&z=16&ie=UTF8&iwloc=&output=embed`;

  return (
    <section id="contact" className="py-12 sm:py-16 bg-[#FFF8E7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8] text-center mb-8">
          {t('map.title')}
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Plain Address + Landmark, Hours, Call & WhatsApp */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-amber-200/80 p-6 sm:p-8 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-[#1F2933] text-base">
                    {t('map.landmarkLabel')}
                  </h3>
                  <p className="text-sm font-semibold text-[#1F2933]">
                    {settings.landmark || settings.address}
                  </p>
                  <p className="text-xs text-[#1F2933]/70">{settings.address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#E9F7EF] text-[#2E9E5B] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#1F2933] text-base">
                    {t('map.hoursTitle')}
                  </h3>
                  <p className="text-sm text-[#1F2933]/80 mt-0.5">
                    {settings.openingHours || t('status.hoursShort')}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#FFF8E7] text-[#1E5FA8] border border-amber-200 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#1F2933] text-base">
                    {t('map.phoneTitle')}
                  </h3>
                  <p className="text-sm font-bold text-[#1E5FA8] mt-0.5">
                    <a href={`tel:${cleanPhone}`} className="hover:underline">
                      {settings.phone}
                    </a>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-100">
              <a
                href={`tel:${cleanPhone}`}
                className="min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-sm transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>{t('common.call')}</span>
              </a>

              <a
                href={whatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#218048] hover:bg-[#1B6A3B] text-white font-bold text-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4 fill-white" aria-hidden="true" />
                <span>{t('common.whatsapp')}</span>
              </a>

              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sm:col-span-2 min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100 text-[#1F2933] border border-amber-300 font-bold text-sm transition-colors"
              >
                <Navigation className="w-4 h-4 text-[#1E5FA8]" aria-hidden="true" />
                <span>{t('map.directionsBtn')}</span>
              </a>
            </div>
          </div>

          {/* Embedded Google Map (IntersectionObserver lazy-mounted) */}
          <div
            ref={mapContainerRef}
            className="lg:col-span-7 bg-white rounded-3xl border border-amber-200/80 p-3 sm:p-4 shadow-xs"
          >
            <div className="w-full h-[300px] sm:h-full min-h-[320px] rounded-2xl overflow-hidden bg-[#FFF8E7] flex items-center justify-center">
              {shouldLoadMap ? (
                <iframe
                  title={t('map.title')}
                  src={mapEmbedUrl}
                  width="100%"
                  height="100%"
                  className="w-full h-full border-0"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShouldLoadMap(true)}
                  className="px-5 py-3 rounded-2xl bg-white border border-amber-200 text-sm font-bold text-[#1E5FA8] shadow-xs cursor-pointer"
                >
                  {t('map.title')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

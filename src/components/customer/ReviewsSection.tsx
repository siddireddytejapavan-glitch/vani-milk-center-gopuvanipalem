'use client';

import React from 'react';
import { Star, ExternalLink } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useShopSettings } from '@/context/ShopSettingsContext';

export default function ReviewsSection() {
  const { t } = useLanguage();
  const { settings } = useShopSettings();

  const reviews = [
    { name: t('reviews.r1Name'), place: t('reviews.r1Place'), text: t('reviews.r1Text') },
    { name: t('reviews.r2Name'), place: t('reviews.r2Place'), text: t('reviews.r2Text') },
    { name: t('reviews.r3Name'), place: t('reviews.r3Place'), text: t('reviews.r3Text') },
  ];

  const reviewLink = settings.googleReviewUrl || settings.googleMapsUrl;

  return (
    <section className="py-12 sm:py-16 bg-white border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8]">
              {t('reviews.title')}
            </h2>
            <p className="text-sm sm:text-base text-[#1F2933]/75 mt-1">
              {t('reviews.subtitle')}
            </p>
          </div>

          {reviewLink && (
            <a
              href={reviewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100/70 text-[#1E5FA8] border border-amber-300 font-bold text-sm transition-colors self-start sm:self-auto"
            >
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden="true" />
              <span>{t('reviews.leaveReview')}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {reviews.map((rev) => (
            <div
              key={rev.name}
              className="bg-[#FFF8E7]/60 rounded-3xl border border-amber-200/80 p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-1" aria-label="5 out of 5 stars">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star
                      key={i}
                      className="w-4 h-4 fill-amber-400 text-amber-500"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-sm text-[#1F2933] leading-relaxed">&ldquo;{rev.text}&rdquo;</p>
              </div>
              <div className="pt-2 border-t border-amber-200/60">
                <p className="font-bold text-sm text-[#1E5FA8]">{rev.name}</p>
                <p className="text-xs text-[#1F2933]/65">{rev.place}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

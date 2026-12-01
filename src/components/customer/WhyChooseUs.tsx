'use client';

import React from 'react';
import { Milk, Award, CalendarCheck, MessageCircle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export default function WhyChooseUs() {
  const { t } = useLanguage();

  const points = [
    { icon: Milk, title: t('why.p1Title'), desc: t('why.p1Desc') },
    { icon: Award, title: t('why.p2Title'), desc: t('why.p2Desc') },
    { icon: CalendarCheck, title: t('why.p3Title'), desc: t('why.p3Desc') },
    { icon: MessageCircle, title: t('why.p4Title'), desc: t('why.p4Desc') },
  ];

  return (
    <section className="py-12 sm:py-16 bg-[#FFF8E7] border-y border-amber-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8] text-center mb-8">
          {t('why.title')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {points.map((point) => {
            const Icon = point.icon;
            return (
              <div
                key={point.title}
                className="bg-white p-6 rounded-3xl border border-amber-200/70 shadow-xs space-y-3"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-extrabold text-[#1F2933]">{point.title}</h3>
                <p className="text-sm text-[#1F2933]/75 leading-relaxed">{point.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

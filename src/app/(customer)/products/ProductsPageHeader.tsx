'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';

export default function ProductsPageHeader() {
  const { t } = useLanguage();

  return (
    <div className="mb-6">
      <h1 className="text-2xl sm:text-4xl font-extrabold text-[#1E5FA8] tracking-tight">
        {t('products.heading')}
      </h1>
      <p className="text-sm sm:text-base text-[#1F2933]/75 mt-1">
        {t('products.subheading')}
      </p>
    </div>
  );
}

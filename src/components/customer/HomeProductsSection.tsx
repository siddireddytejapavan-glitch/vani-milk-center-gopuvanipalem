'use client';

import React, { useState, useMemo, useDeferredValue } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, X } from 'lucide-react';
import ProductCard, { type ProductType } from '@/components/customer/ProductCard';
import { useLanguage } from '@/context/LanguageContext';
import { getLocalizedCategoryName, getLocalizedProductCopy } from '@/lib/translations';

interface CategoryType {
  id: string;
  name: string;
  slug: string;
}

export default function HomeProductsSection({
  products,
  categories,
}: {
  products: ProductType[];
  categories: CategoryType[];
}) {
  const { language, t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category?.slug === selectedCategory);
    }
    if (deferredSearch.trim()) {
      const q = deferredSearch.toLowerCase().trim();
      list = list.filter((p) => {
        const loc = getLocalizedProductCopy(p, language);
        return (
          p.name.toLowerCase().includes(q) ||
          loc.name.toLowerCase().includes(q) ||
          loc.description.toLowerCase().includes(q) ||
          p.variants.some((v) => v.packSize.toLowerCase().includes(q))
        );
      });
    }
    return list;
  }, [products, selectedCategory, deferredSearch, language]);

  return (
    <section id="products" className="py-12 sm:py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8]">
              {t('products.heading')}
            </h2>
            <p className="text-sm sm:text-base text-[#1F2933]/75 mt-1">
              {t('products.subheading')}
            </p>
          </div>

          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E5FA8] hover:underline self-start sm:self-auto"
          >
            <span>{t('products.viewAll')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Search & Real Category Filter Pills */}
        <div className="mb-8 space-y-3">
          <div className="relative max-w-md">
            <Search
              className="w-4 h-4 text-[#1F2933]/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('products.searchPlaceholder')}
              aria-label={t('products.searchPlaceholder')}
              className="w-full min-h-[48px] pl-10 pr-10 py-2.5 rounded-2xl bg-[#FFF8E7]/70 border border-amber-200 text-sm text-[#1F2933] font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1F2933]/60 hover:text-[#1F2933] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#1E5FA8] text-white'
                  : 'bg-[#FFF8E7] text-[#1F2933] border border-amber-200 hover:border-[#1E5FA8]'
              }`}
            >
              {t('products.allCategories')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat.slug
                    ? 'bg-[#1E5FA8] text-white'
                    : 'bg-[#FFF8E7] text-[#1F2933] border border-amber-200 hover:border-[#1E5FA8]'
                }`}
              >
                {getLocalizedCategoryName(cat.slug, cat.name, language)}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-[#FFF8E7]/50 p-10 text-center space-y-3">
            <p className="font-bold text-[#1F2933]">{t('products.noResults')}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1E5FA8] text-white text-sm font-bold cursor-pointer"
            >
              {t('products.resetFilters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

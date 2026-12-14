'use client';

import React, { useState, useMemo, useEffect, useDeferredValue } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, X, SlidersHorizontal, PackageSearch } from 'lucide-react';
import ProductCard, { type ProductType } from '@/components/customer/ProductCard';
import { useLanguage } from '@/context/LanguageContext';
import { getLocalizedCategoryName, getLocalizedProductCopy } from '@/lib/translations';

interface CategoryType {
  id: string;
  name: string;
  slug: string;
}

export default function ProductsClientView({
  initialProducts,
  categories,
}: {
  initialProducts: ProductType[];
  categories: CategoryType[];
}) {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const { language, t } = useLanguage();
  const [products, setProducts] = useState<ProductType[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc'>('popular');
  const [inStockOnly, setInStockOnly] = useState(false);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category?.slug === selectedCategory);
    }

    if (inStockOnly) {
      list = list.filter((p) =>
        p.variants.some((v) => v.isAvailable && (v.inStock ?? true))
      );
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

    list.sort((a, b) => {
      const aPrices = a.variants?.map((v) => v.price).filter((p) => p > 0) || [];
      const bPrices = b.variants?.map((v) => v.price).filter((p) => p > 0) || [];
      const aMin = aPrices.length > 0 ? Math.min(...aPrices) : 0;
      const bMin = bPrices.length > 0 ? Math.min(...bPrices) : 0;

      if (sortBy === 'price-asc') return aMin - bMin;
      if (sortBy === 'price-desc') return bMin - aMin;
      return 0;
    });

    return list;
  }, [products, selectedCategory, deferredSearch, sortBy, inStockOnly, language]);

  return (
    <div className="space-y-6">
      {/* Search & Filter Controls */}
      <div className="bg-[#FFF8E7] p-4 sm:p-5 rounded-3xl border border-amber-200/80 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-6 relative">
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
              className="w-full min-h-[48px] pl-10 pr-10 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1F2933]/60 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-3 relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'popular' | 'price-asc' | 'price-desc')}
              aria-label={t('products.sortPopular')}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm font-bold text-[#1F2933] appearance-none cursor-pointer"
            >
              <option value="popular">{t('products.sortPopular')}</option>
              <option value="price-asc">{t('products.sortPriceLow')}</option>
              <option value="price-desc">{t('products.sortPriceHigh')}</option>
            </select>
            <SlidersHorizontal
              className="w-4 h-4 text-[#1F2933]/50 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          <div className="md:col-span-3 flex items-center md:justify-end">
            <label className="min-h-[44px] flex items-center gap-2 cursor-pointer text-sm font-bold text-[#1F2933] select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="w-5 h-5 rounded text-[#1E5FA8] border-slate-300"
              />
              <span>{t('products.availableOnly')}</span>
            </label>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-2 border-t border-amber-200/70">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0 cursor-pointer transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#1E5FA8] text-white'
                : 'bg-white text-[#1F2933] border border-slate-200'
            }`}
          >
            {t('products.allCategories')} ({products.length})
          </button>

          {categories.map((cat) => {
            const count = products.filter((p) => p.category?.slug === cat.slug).length;
            if (count === 0) return null;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0 cursor-pointer transition-colors ${
                  selectedCategory === cat.slug
                    ? 'bg-[#1E5FA8] text-white'
                    : 'bg-white text-[#1F2933] border border-slate-200'
                }`}
              >
                {getLocalizedCategoryName(cat.slug, cat.name, language)} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#1F2933]/70 font-semibold px-1">
        <span>
          {t('products.showing')}: {filteredProducts.length} / {products.length}
        </span>
        {(searchQuery || selectedCategory !== 'all' || inStockOnly) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setInStockOnly(false);
            }}
            className="text-[#1E5FA8] font-bold hover:underline cursor-pointer"
          >
            {t('products.resetFilters')}
          </button>
        )}
      </div>

      {/* Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-[#FFF8E7]/50 rounded-3xl border border-amber-200 p-12 text-center max-w-lg mx-auto">
          <PackageSearch className="w-10 h-10 text-[#1E5FA8] mx-auto mb-3" aria-hidden="true" />
          <h3 className="text-lg font-extrabold text-[#1F2933]">{t('products.noResults')}</h3>
          <p className="text-sm text-[#1F2933]/75 mt-1 mb-5">{t('products.noResultsDesc')}</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setInStockOnly(false);
            }}
            className="min-h-[48px] px-6 py-2.5 bg-[#1E5FA8] text-white font-bold rounded-2xl text-sm cursor-pointer"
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
  );
}

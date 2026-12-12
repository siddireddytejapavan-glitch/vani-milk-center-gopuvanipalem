'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Plus, Minus, ShoppingCart, Check, MessageCircle, Zap } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { formatINR } from '@/lib/utils';
import {
  getLocalizedCategoryName,
  getLocalizedPackSize,
  getLocalizedProductCopy,
} from '@/lib/translations';
import { generateWhatsAppLink } from '@/lib/whatsapp';

export interface VariantType {
  id: string;
  packSize: string;
  unit: string;
  price: number;
  isAvailable: boolean;
  inStock?: boolean;
  stockQuantity?: number;
}

export interface ProductType {
  id: string;
  name: string;
  description: string;
  quality: string;
  imageUrl: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  variants: VariantType[];
}

export default function ProductCard({ product }: { product: ProductType }) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { addItem, setIsDrawerOpen } = useCart();
  const { language, t } = useLanguage();
  const { settings } = useShopSettings();
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedAnimation, setAddedAnimation] = useState(false);

  const localized = getLocalizedProductCopy(product, language);
  const categoryLabel = product.category
    ? getLocalizedCategoryName(product.category.slug, product.category.name, language)
    : '';

  const currentVariant =
    product.variants && product.variants.length > 0
      ? product.variants[selectedVariantIndex] || product.variants[0]
      : null;

  const isVariantAvailable = (v: VariantType | null) => {
    if (!v || !v.isAvailable) return false;
    if (typeof v.inStock === 'boolean') return v.inStock;
    if (typeof v.stockQuantity === 'number') return v.stockQuantity > 0;
    return true;
  };

  const isOutOfStock = !isVariantAvailable(currentVariant);
  const isPriceOnRequest = !currentVariant || currentVariant.price <= 0;

  const buildCartPayload = () => {
    if (!currentVariant) return null;
    return {
      variantId: currentVariant.id,
      productId: product.id,
      productName: localized.name,
      packSize: getLocalizedPackSize(currentVariant.packSize, language),
      unitPrice: currentVariant.price,
      quantity,
      imageUrl: product.imageUrl || '/images/default-dairy.jpg',
      inStock: true,
      categoryName: categoryLabel,
    };
  };

  const handleAddToCart = () => {
    if (isOutOfStock || isPriceOnRequest) return;
    const item = buildCartPayload();
    if (!item) return;
    addItem(item);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1400);
  };

  const handleBuyNow = () => {
    if (isOutOfStock || isPriceOnRequest) return;
    const item = buildCartPayload();
    if (!item) return;
    addItem(item);
    setIsDrawerOpen(false);
    router.push('/cart');
  };

  const handleSelectVariant = (index: number) => {
    setSelectedVariantIndex(index);
    setQuantity(1);
  };

  const enquireUrl = generateWhatsAppLink(
    settings.whatsappNumber,
    `Hello Vani Milk Center, please share the price and availability for ${product.name} (${currentVariant?.packSize || ''}).`
  );

  return (
    <motion.article
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      transition={{ duration: 0.2 }}
      className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden"
    >
      {/* Product Image */}
      <div className="relative h-52 sm:h-56 w-full bg-[#FFF8E7] overflow-hidden">
        <Image
          src={product.imageUrl || '/images/default-dairy.jpg'}
          alt={localized.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover"
          loading="lazy"
          unoptimized={Boolean(product.imageUrl?.startsWith('data:'))}
        />

        {categoryLabel && (
          <span className="absolute top-3 left-3 bg-white/95 text-[#1F2933] text-xs font-bold px-3 py-1 rounded-full shadow-xs">
            {categoryLabel}
          </span>
        )}

        {isOutOfStock && (
          <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center p-4">
            <span className="bg-rose-600 text-white font-bold px-4 py-1.5 rounded-full text-xs uppercase tracking-wide shadow">
              {t('products.soldOut')}
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-extrabold text-[#1F2933] leading-snug">
              {localized.name}
            </h3>
            <span
              className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                isOutOfStock
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-[#E9F7EF] text-[#237D47] border border-emerald-200'
              }`}
            >
              {isOutOfStock ? t('products.soldOut') : t('products.available')}
            </span>
          </div>

          <p className="text-sm text-[#1F2933]/75 mt-1.5 line-clamp-2 leading-relaxed">
            {localized.description}
          </p>

          {/* Pack Size Picker showing price for EVERY pack size */}
          <div className="mt-4">
            <p className="text-xs font-bold text-[#1F2933]/80 mb-2">
              {t('products.pickSize')}
            </p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((variant, idx) => {
                const isSelected = idx === selectedVariantIndex;
                const variantSoldOut = !isVariantAvailable(variant);
                const sizeLabel = getLocalizedPackSize(variant.packSize, language);
                const priceLabel =
                  variant.price > 0 ? formatINR(variant.price) : t('common.askWhatsapp');

                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => handleSelectVariant(idx)}
                    aria-pressed={isSelected}
                    className={`min-h-[44px] px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#1E5FA8] border-[#1E5FA8] text-white shadow-xs'
                        : variantSoldOut
                        ? 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                        : 'bg-[#FFF8E7] border-amber-200 text-[#1F2933] hover:border-[#1E5FA8]'
                    }`}
                  >
                    <span>{sizeLabel}</span>
                    <span className={isSelected ? 'text-white/90' : 'text-[#1E5FA8]'}>
                      · {priceLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Selected Price + Add to Cart / Buy Now / Ask on WhatsApp */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            {isPriceOnRequest ? (
              <span className="text-base font-extrabold text-[#1E5FA8]">
                {t('common.askWhatsapp')}
              </span>
            ) : (
              <div>
                <span className="text-2xl font-extrabold text-[#1F2933]">
                  {formatINR(currentVariant.price)}
                </span>
                <span className="text-xs text-[#1F2933]/70 ml-1.5 font-medium">
                  / {getLocalizedPackSize(currentVariant.packSize, language)}
                </span>
              </div>
            )}
          </div>

          {isPriceOnRequest ? (
            <a
              href={enquireUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#218048] hover:bg-[#1B6A3B] text-white font-bold text-sm shadow-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4 fill-white" aria-hidden="true" />
              <span>{t('products.enquireWhatsapp')}</span>
            </a>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                {/* Quantity Stepper */}
                <div className="flex items-center bg-slate-100 rounded-2xl p-1 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1 || isOutOfStock}
                    aria-label="Decrease quantity"
                    className="w-10 h-10 rounded-xl bg-white text-[#1F2933] font-bold flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-extrabold text-sm text-[#1F2933]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                    disabled={isOutOfStock}
                    aria-label="Increase quantity"
                    className="w-10 h-10 rounded-xl bg-white text-[#1F2933] font-bold flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Add to Cart Button */}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock}
                  className={`flex-1 min-h-[48px] flex items-center justify-center gap-2 py-3 px-4 rounded-2xl font-bold text-sm transition-colors cursor-pointer ${
                    addedAnimation
                      ? 'bg-[#218048] text-white'
                      : isOutOfStock
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : 'bg-[#218048] hover:bg-[#1B6A3B] text-white shadow-xs'
                  }`}
                >
                  {addedAnimation ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{t('products.added')}</span>
                    </>
                  ) : isOutOfStock ? (
                    <span>{t('products.soldOut')}</span>
                  ) : (
                    <>
                      <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                      <span>{t('products.addToCart')}</span>
                    </>
                  )}
                </button>
              </div>

              {!isOutOfStock && (
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-[#EAF2FB] hover:bg-sky-100 text-[#1E5FA8] font-bold text-sm border border-sky-200 transition-colors cursor-pointer"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  <span>{t('products.buyNow')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}

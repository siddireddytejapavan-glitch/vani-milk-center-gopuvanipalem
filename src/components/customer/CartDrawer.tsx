'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { X, Trash2, Plus, Minus, ShoppingBag, MessageCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatINR } from '@/lib/utils';

export default function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    setIsDrawerOpen,
    updateQuantity,
    removeItem,
    totalAmount,
    totalItems,
  } = useCart();
  const { t } = useLanguage();

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label={t('cart.title')}>
      <div
        onClick={() => setIsDrawerOpen(false)}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-[#FFF8E7]">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-[#1E5FA8]" aria-hidden="true" />
              <h2 className="font-extrabold text-[#1F2933] text-lg">
                {t('cart.title')}
              </h2>
              <span className="text-xs bg-[#1E5FA8] text-white font-bold px-2.5 py-0.5 rounded-full">
                {totalItems} {totalItems === 1 ? t('common.item') : t('common.items')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="min-h-[44px] min-w-[44px] rounded-xl text-[#1F2933]/70 hover:bg-white flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Items */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {items.length === 0 ? (
              <div className="text-center py-14 px-4">
                <div className="w-16 h-16 bg-[#EAF2FB] rounded-full flex items-center justify-center mx-auto mb-4 text-[#1E5FA8]">
                  <ShoppingBag className="w-8 h-8" aria-hidden="true" />
                </div>
                <h3 className="font-extrabold text-[#1F2933] text-lg">{t('cart.empty')}</h3>
                <p className="text-[#1F2933]/70 text-sm mt-1 mb-6 max-w-xs mx-auto">
                  {t('cart.emptyDesc')}
                </p>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="min-h-[48px] px-6 py-3 bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold rounded-2xl text-sm cursor-pointer"
                >
                  {t('cart.browseProducts')}
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-3.5 p-3.5 rounded-2xl bg-[#FFF8E7]/60 border border-amber-200/70"
                >
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-white shrink-0 border border-slate-200">
                    <Image
                      src={item.imageUrl || '/images/default-dairy.jpg'}
                      alt={item.productName}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <h4 className="font-bold text-[#1F2933] text-sm truncate">
                          {item.productName}
                        </h4>
                        <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded bg-[#EAF2FB] text-[#1E5FA8] mt-0.5">
                          {item.packSize}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="text-slate-400 hover:text-rose-600 p-1.5 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-amber-200/50">
                      <span className="text-xs text-[#1F2933]/70 font-semibold">
                        {formatINR(item.unitPrice)}
                      </span>

                      <div className="flex items-center gap-1.5 bg-white rounded-xl border border-slate-200 px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className="w-8 h-8 flex items-center justify-center text-[#1F2933] hover:bg-slate-100 rounded-lg cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-sm font-bold text-[#1F2933] min-w-[20px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className="w-8 h-8 flex items-center justify-center text-[#1F2933] hover:bg-slate-100 rounded-lg cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="font-extrabold text-[#1F2933] text-sm">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="p-5 bg-white border-t border-slate-200 space-y-3">
              <div className="flex justify-between font-extrabold text-[#1F2933] text-lg">
                <span>{t('cart.subtotal')}</span>
                <span className="text-[#1E5FA8]">{formatINR(totalAmount)}</span>
              </div>

              <Link
                href="/cart"
                onClick={() => setIsDrawerOpen(false)}
                className="w-full min-h-[50px] flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-base shadow transition-colors"
              >
                <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
                <span>{t('cart.sendWhatsapp')}</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="w-full py-2 text-xs font-bold text-[#1F2933]/70 hover:text-[#1E5FA8] text-center cursor-pointer"
              >
                {t('cart.continueShopping')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

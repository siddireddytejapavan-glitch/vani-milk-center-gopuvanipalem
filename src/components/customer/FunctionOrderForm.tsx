'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Calendar, MessageCircle, AlertCircle } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateWhatsAppLink } from '@/lib/whatsapp';

export default function FunctionOrderForm() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();

  const [eventDate, setEventDate] = useState('');
  const [item, setItem] = useState('Curd Bucket');
  const [bucketSize, setBucketSize] = useState('10 kg');
  const [quantity, setQuantity] = useState('2');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!eventDate) {
      setError(t('function.errDate'));
      return;
    }
    const qtyNum = parseInt(quantity, 10);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setError(t('function.errQty'));
      return;
    }
    if (!name.trim()) {
      setError(t('cart.errName'));
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setError(t('cart.errPhone'));
      return;
    }
    if (!village.trim()) {
      setError(t('function.errVillage'));
      return;
    }

    const msg =
      `🎉 *Function / Bulk Dairy Order — ${settings.shopName}*\n\n` +
      `📅 *Date:* ${eventDate}\n` +
      `🥣 *Item:* ${item}\n` +
      (item === 'Curd Bucket' ? `🪣 *Bucket Size:* ${bucketSize}\n` : '') +
      `🔢 *Quantity:* ${qtyNum}\n\n` +
      `👤 *Name:* ${name.trim()}\n` +
      `📞 *Phone:* ${cleanPhone}\n` +
      `📍 *Village / Venue:* ${village.trim()}\n\n` +
      `Please confirm availability and price.`;

    const url = generateWhatsAppLink(settings.whatsappNumber, msg);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <section id="functions" className="py-12 sm:py-16 bg-[#FFF8E7] border-y border-amber-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Visual + Heading */}
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white text-[#1E5FA8] text-xs font-bold border border-amber-200">
              {t('function.badge')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8] leading-tight">
              {t('function.title')}
            </h2>
            <p className="text-sm sm:text-base text-[#1F2933]/80 leading-relaxed">
              {t('function.subtitle')}
            </p>

            <div className="relative rounded-3xl overflow-hidden border border-amber-200 shadow-sm aspect-[4/3] bg-white">
              <Image
                src="/images/products/curd-bucket.jpg"
                alt={t('function.title')}
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
                loading="lazy"
              />
            </div>
          </div>

          {/* Interactive Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-amber-200/80 shadow-sm p-6 sm:p-8">
            {error && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="fn-date" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                  {t('function.date')} *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#1E5FA8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="fn-date"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full min-h-[48px] pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fn-item" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                  {t('function.item')} *
                </label>
                <select
                  id="fn-item"
                  value={item}
                  onChange={(e) => setItem(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                >
                  <option value="Curd Bucket">{t('function.itemCurdBucket')}</option>
                  <option value="Bulk Milk">{t('function.itemMilk')}</option>
                  <option value="Paneer / Ghee">{t('function.itemPaneerGhee')}</option>
                </select>
              </div>

              {item === 'Curd Bucket' && (
                <div>
                  <label htmlFor="fn-bucket" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                    {t('function.bucketSize')}
                  </label>
                  <select
                    id="fn-bucket"
                    value={bucketSize}
                    onChange={(e) => setBucketSize(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                  >
                    <option value="5 kg">5 kg</option>
                    <option value="10 kg">10 kg</option>
                    <option value="20 kg">20 kg</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="fn-qty" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                  {t('function.quantity')} *
                </label>
                <input
                  id="fn-qty"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                />
              </div>

              <div>
                <label htmlFor="fn-name" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                  {t('function.name')} *
                </label>
                <input
                  id="fn-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('cart.namePlaceholder')}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                />
              </div>

              <div>
                <label htmlFor="fn-phone" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                  {t('function.phone')} *
                </label>
                <input
                  id="fn-phone"
                  type="tel"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('cart.phonePlaceholder')}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="fn-village" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                  {t('function.village')} *
                </label>
                <input
                  id="fn-village"
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={t('cart.addressPlaceholder')}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#1F2933] font-medium"
                />
              </div>

              <div className="sm:col-span-2 pt-2">
                <button
                  type="submit"
                  className="w-full min-h-[52px] flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#2E9E5B] hover:bg-[#237D47] text-white font-bold text-base shadow transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
                  <span>{t('function.submit')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

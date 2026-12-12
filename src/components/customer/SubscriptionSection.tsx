'use client';

import React, { useState } from 'react';
import { MessageCircle, Truck, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { generateWhatsAppLink } from '@/lib/whatsapp';

export default function SubscriptionSection() {
  const { settings } = useShopSettings();
  const { t } = useLanguage();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [milkType, setMilkType] = useState('Cow Milk');
  const [dailyQty, setDailyQty] = useState('1 Litre');
  const [slot, setSlot] = useState('Morning');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice('');

    if (!name.trim()) {
      setError(t('cart.errName'));
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setError(t('cart.errPhone'));
      return;
    }
    if (!address.trim()) {
      setError(t('cart.errAddress'));
      return;
    }

    setSubmitting(true);
    try {
      await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name.trim(),
          customerPhone: cleanPhone,
          address: address.trim(),
          milkType,
          dailyQtyLabel: dailyQty,
          deliverySlot: slot,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
      });
      setSavedNotice(t('sub.savedSuccess'));
    } catch {
      // Proceed to WhatsApp even if offline
    } finally {
      setSubmitting(false);
    }

    const msg =
      `🥛 *Monthly Milk Subscription — ${settings.shopName}*\n\n` +
      `👤 *Name:* ${name.trim()}\n` +
      `📞 *Phone:* ${cleanPhone}\n` +
      `🐮 *Milk Type:* ${milkType}\n` +
      `🥛 *Daily Quantity:* ${dailyQty}\n` +
      `⏰ *Preferred Time:* ${slot}\n` +
      (startDate ? `📅 *Start Date:* ${startDate}\n` : '') +
      (endDate ? `📅 *End Date:* ${endDate}\n` : '') +
      `📍 *Address:* ${address.trim()}\n\n` +
      `Please start daily milk delivery.`;

    const url = generateWhatsAppLink(settings.whatsappNumber, msg);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <section id="subscription" className="py-12 sm:py-16 bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#EAF2FB]/60 rounded-3xl border border-sky-200/80 p-6 sm:p-10 space-y-6">
          <div className="space-y-2 text-center sm:text-left">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#1E5FA8] text-xs font-bold border border-sky-200">
              <Truck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('sub.badge')}</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E5FA8]">
              {t('sub.title')}
            </h2>
            <p className="text-sm sm:text-base text-[#1F2933]/80">
              {t('sub.subtitle')}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {savedNotice && (
            <div className="p-3.5 rounded-2xl bg-[#E9F7EF] border border-emerald-200 text-[#237D47] text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sub-name" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('cart.name')} *
              </label>
              <input
                id="sub-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('cart.namePlaceholder')}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              />
            </div>

            <div>
              <label htmlFor="sub-phone" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('cart.phone')} *
              </label>
              <input
                id="sub-phone"
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('cart.phonePlaceholder')}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              />
            </div>

            <div>
              <label htmlFor="sub-milk-type" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('sub.milkType')}
              </label>
              <select
                id="sub-milk-type"
                value={milkType}
                onChange={(e) => setMilkType(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              >
                <option value="Cow Milk">{t('sub.cowMilk')}</option>
                <option value="Buffalo Milk">{t('sub.buffaloMilk')}</option>
                <option value="Cow & Buffalo Milk">{t('sub.bothMilk')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="sub-qty" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('sub.dailyQty')}
              </label>
              <select
                id="sub-qty"
                value={dailyQty}
                onChange={(e) => setDailyQty(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              >
                <option value="500 ml">500 ml</option>
                <option value="1 Litre">1 Litre</option>
                <option value="1.5 Litres">1.5 Litres</option>
                <option value="2 Litres">2 Litres</option>
                <option value="3+ Litres">3+ Litres</option>
              </select>
            </div>

            <div>
              <label htmlFor="sub-slot" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('sub.slot')}
              </label>
              <select
                id="sub-slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              >
                <option value="Morning">{t('sub.slotMorning')}</option>
                <option value="Evening">{t('sub.slotEvening')}</option>
                <option value="Morning & Evening">{t('sub.slotBoth')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="sub-start" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('sub.startDate')}
              </label>
              <input
                id="sub-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              />
            </div>

            <div>
              <label htmlFor="sub-end" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('sub.endDate')}
              </label>
              <input
                id="sub-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              />
            </div>

            <div>
              <label htmlFor="sub-address" className="block text-xs font-bold text-[#1F2933] mb-1.5">
                {t('sub.villageAddress')} *
              </label>
              <input
                id="sub-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t('cart.addressPlaceholder')}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#1F2933] font-medium"
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[52px] flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#218048] hover:bg-[#1B6A3B] text-white font-bold text-base shadow transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                ) : (
                  <MessageCircle className="w-5 h-5 fill-white" aria-hidden="true" />
                )}
                <span>{t('sub.submit')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

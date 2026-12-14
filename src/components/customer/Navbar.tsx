'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ShoppingBag, Phone, Menu, X, Globe, ShieldCheck, Truck } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useShopSettings } from '@/context/ShopSettingsContext';
import { useLanguage, type Language } from '@/context/LanguageContext';
import InstallAppButton from './InstallAppButton';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { totalItems, setIsDrawerOpen } = useCart();
  const { settings } = useShopSettings();
  const { language, setLanguage, t } = useLanguage();
  const pathname = usePathname();

  const navLinks = [
    { name: t('nav.home'), href: '/' },
    { name: t('nav.products'), href: '/products' },
    { name: t('nav.functions'), href: '/#functions' },
    { name: t('nav.subscription'), href: '/#subscription' },
    { name: t('nav.about'), href: '/about' },
    { name: t('nav.contact'), href: '/contact' },
  ];

  const languages: { code: Language; label: string }[] = [
    { code: 'te', label: 'తెలుగు' },
    { code: 'en', label: 'EN' },
    { code: 'hi', label: 'हिन्दी' },
  ];

  const cleanPhone = settings.phone.replace(/\s+/g, '');

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-2.5 min-w-0 shrink">
            <div className="relative h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-[#FFF8E7] border border-amber-200/70 flex items-center justify-center shrink-0 overflow-hidden">
              <Image
                src={settings.logoUrl || '/images/shop-logo.svg'}
                alt={t('brand.fullName')}
                width={44}
                height={44}
                className="object-contain p-1"
                priority
              />
            </div>
            <div className="min-w-0">
              <span className="block font-extrabold text-[#1E5FA8] text-sm sm:text-lg leading-tight truncate">
                {t('brand.name')}
              </span>
              <span className="block text-[11px] font-semibold text-[#1F2933]/70 truncate">
                {t('brand.place')}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#EAF2FB] text-[#1E5FA8]'
                      : 'text-[#1F2933] hover:text-[#1E5FA8] hover:bg-slate-50'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Language Switch, Call, Cart, Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Language Switcher */}
            <div
              role="group"
              aria-label="Language switch"
              className="flex items-center bg-[#FFF8E7] rounded-xl p-0.5 border border-amber-200/80"
            >
              <Globe className="w-3.5 h-3.5 text-[#1E5FA8] ml-1.5 mr-0.5 hidden sm:block" aria-hidden="true" />
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  aria-pressed={language === lang.code}
                  className={`min-h-[36px] px-2 sm:px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    language === lang.code
                      ? 'bg-[#1E5FA8] text-white shadow-xs'
                      : 'text-[#1F2933] hover:bg-white/70'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            {/* Install Customer PWA Button */}
            <InstallAppButton app="customer" />

            {/* Admin Panel Login Icon (no credentials exposed) */}
            <Link
              href="/admin/login"
              aria-label="Admin Panel"
              title="Admin Panel"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-100 hover:bg-[#EAF2FB] text-[#1E5FA8] flex items-center justify-center transition-colors border border-slate-200"
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </Link>

            {/* Desktop Call Button */}
            <a
              href={`tel:${cleanPhone}`}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white text-sm font-bold shadow-xs transition-colors"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              <span>{t('common.call')}</span>
            </a>

            {/* Cart Button */}
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label={t('nav.cart')}
              className="relative min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-[#EAF2FB] hover:bg-[#d7e7f8] text-[#1E5FA8] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#2E9E5B] text-white text-[11px] font-bold min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center shadow-xs">
                  {totalItems}
                </span>
              )}
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={t('nav.menu')}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl text-[#1F2933] hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center min-h-[48px] px-4 rounded-xl text-base font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#EAF2FB] text-[#1E5FA8]'
                    : 'text-[#1F2933] hover:bg-slate-50'
                }`}
              >
                {link.name}
              </Link>
            );
          })}

          <div className="pt-3 mt-2 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <InstallAppButton app="customer" showOnMobile className="flex-1 justify-center min-h-[46px]" />
              <Link
                href="/delivery"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3.5 rounded-xl bg-[#E9F7EF] text-[#218048] border border-emerald-200 text-xs font-bold"
              >
                <Truck className="w-4 h-4" aria-hidden="true" />
                <span>Delivery App</span>
              </Link>
              <Link
                href="/admin/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3.5 rounded-xl bg-slate-100 text-[#1E5FA8] border border-slate-200 text-xs font-bold"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Admin Panel</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

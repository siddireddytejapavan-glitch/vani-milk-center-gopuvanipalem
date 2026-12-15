'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallAppButtonProps {
  app?: 'customer' | 'delivery' | 'admin';
  label?: string;
  showOnMobile?: boolean;
  variant?: 'cream' | 'green' | 'blue' | 'slate';
  className?: string;
}

const APP_TITLES: Record<'customer' | 'delivery' | 'admin', string> = {
  customer: 'Vani Milk Center (Customer App)',
  delivery: 'Vani Delivery Partner App',
  admin: 'Vani Milk Center Admin Panel',
};

export default function InstallAppButton({
  app = 'customer',
  label,
  showOnMobile = false,
  variant = 'cream',
  className = '',
}: InstallAppButtonProps) {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const displayLabel = label || t('pwa.installBtn');
  const visibilityClass = showOnMobile ? 'inline-flex' : 'hidden md:inline-flex';
  const colorClass =
    variant === 'green'
      ? 'bg-[#E9F7EF] hover:bg-emerald-100 text-[#218048] border border-emerald-200'
      : variant === 'blue'
      ? 'bg-[#EAF2FB] hover:bg-sky-100 text-[#1E5FA8] border border-sky-200'
      : variant === 'slate'
      ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
      : 'bg-[#FFF8E7] hover:bg-amber-100 text-[#1E5FA8] border border-amber-200';

  return (
    <>
      {!isInstalled && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`${visibilityClass} items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${colorClass} ${className}`}
          aria-label={displayLabel}
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{displayLabel}</span>
        </button>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-amber-200 p-6 max-w-sm w-full space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#1E5FA8]">
                {APP_TITLES[app]}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 text-slate-500 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#1F2933]/85 leading-relaxed">
              {app === 'customer'
                ? t('pwa.iosGuide')
                : `Install ${APP_TITLES[app]} directly to your home screen or desktop so it opens in its own standalone window.`}
            </p>
            <ul className="text-xs text-[#1F2933]/75 space-y-1.5 list-disc pl-4">
              <li>
                <strong>Android Chrome:</strong> Open this exact page, tap the ⋮ menu → <em>Add to Home screen</em> or <em>Install app</em>.
              </li>
              <li>
                <strong>Desktop Chrome / Edge:</strong> Click the Install icon in the address bar → <em>Install {APP_TITLES[app]}</em>.
              </li>
              <li>
                <strong>iPhone Safari:</strong> Tap Share → <em>Add to Home Screen</em>.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#1E5FA8] text-white font-bold text-sm cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}

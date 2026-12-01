'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_SHOP_SETTINGS, type ShopSettingsData } from '@/lib/catalog';

export type { ShopSettingsData };

export interface MenuProductLink {
  id: string;
  name: string;
  categorySlug?: string;
}

const ShopSettingsContext = createContext<{
  settings: ShopSettingsData;
  menuProducts: MenuProductLink[];
  refreshSettings: () => Promise<void>;
}>({
  settings: DEFAULT_SHOP_SETTINGS,
  menuProducts: [],
  refreshSettings: async () => {},
});

export const ShopSettingsProvider: React.FC<{
  initialSettings?: ShopSettingsData;
  initialMenuProducts?: MenuProductLink[];
  children: React.ReactNode;
}> = ({ initialSettings, initialMenuProducts = [], children }) => {
  const [settings, setSettings] = useState<ShopSettingsData>(
    initialSettings ? { ...DEFAULT_SHOP_SETTINGS, ...initialSettings } : DEFAULT_SHOP_SETTINGS
  );
  const [menuProducts, setMenuProducts] = useState<MenuProductLink[]>(initialMenuProducts);

  useEffect(() => {
    if (initialSettings) {
      setSettings({ ...DEFAULT_SHOP_SETTINGS, ...initialSettings });
    }
  }, [initialSettings]);

  useEffect(() => {
    if (initialMenuProducts.length > 0) {
      setMenuProducts(initialMenuProducts);
    }
  }, [initialMenuProducts]);

  const refreshSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setSettings({ ...DEFAULT_SHOP_SETTINGS, ...data.settings });
        }
      }
    } catch (e) {
      console.error('Failed to fetch shop settings', e);
    }
  };

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'vani_shop_settings_timestamp') {
        refreshSettings();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <ShopSettingsContext.Provider value={{ settings, menuProducts, refreshSettings }}>
      {children}
    </ShopSettingsContext.Provider>
  );
};

export function useShopSettings() {
  return useContext(ShopSettingsContext);
}

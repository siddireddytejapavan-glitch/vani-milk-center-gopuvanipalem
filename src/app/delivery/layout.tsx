import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Delivery Partner App | Vani Milk Center',
  manifest: '/delivery/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Vani Delivery',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function DeliveryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

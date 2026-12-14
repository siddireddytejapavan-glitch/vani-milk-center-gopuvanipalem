import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Cart & Checkout | ఆర్డర్ బుట్ట',
  robots: {
    index: false,
    follow: true,
  },
};

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

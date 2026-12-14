import type { Metadata } from 'next';
import React from 'react';
import QRCode from 'qrcode';
import QrPoster from '@/components/customer/QrPoster';

export const metadata: Metadata = {
  title: 'Shop Counter QR Code Poster | Vani Milk Center',
  description:
    'Scan to check today’s fresh milk & curd prices and order via WhatsApp from Vani Milk Center, Gopuvanipalem.',
  alternates: { canonical: '/qr' },
};

export const dynamic = 'force-dynamic';

export default async function QrPage() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://vani-milk-center-gopuvanipalem.vercel.app'
  ).replace(/\/$/, '');

  const qrSvgMarkup = await QRCode.toString(siteUrl, {
    type: 'svg',
    margin: 1,
    width: 320,
    color: {
      dark: '#1F2933',
      light: '#FFFFFF',
    },
  });

  return <QrPoster qrSvgMarkup={qrSvgMarkup} siteUrl={siteUrl} />;
}

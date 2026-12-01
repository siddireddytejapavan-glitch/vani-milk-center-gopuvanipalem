import React from 'react';
import QRCode from 'qrcode';
import QrPoster from '@/components/customer/QrPoster';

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

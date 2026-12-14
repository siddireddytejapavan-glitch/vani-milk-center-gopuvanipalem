import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

export async function GET() {
  return NextResponse.json(
    {
      id: '/delivery',
      name: 'Vani Milk Center — Delivery Boy App',
      short_name: 'Vani Delivery',
      description:
        'Delivery partner mobile app for Vani Milk Center, Gopuvanipalem: assigned orders, route navigation, live GPS sharing, and delivery updates.',
      start_url: '/delivery',
      scope: '/delivery',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#FFF8E7',
      theme_color: '#2E9E5B',
      icons: [
        {
          src: '/icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    {
      headers: {
        'Content-Type': 'application/manifest+json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    }
  );
}

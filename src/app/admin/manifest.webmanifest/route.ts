import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

export async function GET() {
  return NextResponse.json(
    {
      id: '/admin',
      name: 'Vani Milk Center — Admin Panel',
      short_name: 'Vani Admin',
      description:
        'Owner & Admin Console for Vani Milk Center, Gopuvanipalem: manage orders, products, stock, subscriptions, and delivery boy tokens.',
      start_url: '/admin',
      scope: '/admin',
      display: 'standalone',
      orientation: 'any',
      background_color: '#0F172A',
      theme_color: '#1E5FA8',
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

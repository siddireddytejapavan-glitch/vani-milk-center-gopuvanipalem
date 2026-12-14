import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Vani Milk Center — Gopuvanipalem',
    short_name: 'Vani Milk',
    description:
      'Fresh milk, thick curd, function curd buckets, and daily milk subscriptions in Gopuvanipalem, Andhra Pradesh.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FFF8E7',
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
  };
}

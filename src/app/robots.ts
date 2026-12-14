import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://vani-milk-center-gopuvanipalem.vercel.app'
  ).replace(/\/$/, '');

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api', '/delivery', '/track', '/orders', '/cart', '/offline'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

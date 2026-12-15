import type { Metadata, Viewport } from 'next';
import { Poppins, Noto_Sans_Telugu } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { ShopSettingsProvider } from '@/context/ShopSettingsContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { getAllProductsAndCategories, getShopSettings } from '@/lib/catalog';
import AppUpdater from '@/components/AppUpdater';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-poppins',
  display: 'swap',
});

const notoTelugu = Noto_Sans_Telugu({
  subsets: ['telugu'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-noto-telugu',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1E5FA8',
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ? process.env.NEXT_PUBLIC_SITE_URL.startsWith('http')
    ? process.env.NEXT_PUBLIC_SITE_URL
    : `https://${process.env.NEXT_PUBLIC_SITE_URL}`
  : process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : 'https://vani-milk-center-gopuvanipalem.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Vani Milk Center',
  },
  title: {
    default: 'వాణీ మిల్క్ సెంటర్, గోపువానిపాలెం | Vani Milk Center — Fresh Milk & Curd',
    template: '%s | Vani Milk Center, Gopuvanipalem',
  },
  description:
    'గోపువానిపాలెంలో ప్రతిరోజూ స్వచ్ఛమైన తాజా పాలు, గడ్డ పెరుగు మరియు శుభకార్యాలకు పెరుగు బకెట్లు. Fresh farm milk, thick curd, and function curd buckets in Gopuvanipalem, AP 521002. Call 7995597719.',
  keywords: [
    'vani milk center',
    'gopuvanipalem',
    'fresh milk gopuvanipalem',
    'curd buckets',
    'marriage curd order',
    'వాణీ మిల్క్ సెంటర్',
    'గోపువానిపాలెం',
    'తాజా పాలు',
    'పెరుగు బకెట్లు',
  ],
  openGraph: {
    type: 'website',
    locale: 'te_IN',
    alternateLocale: ['en_IN', 'hi_IN'],
    title: 'వాణీ మిల్క్ సెంటర్, గోపువానిపాలెం | Vani Milk Center',
    description:
      'Fresh milk and curd, every day. Daily home delivery & function curd buckets in Gopuvanipalem. WhatsApp or Call 7995597719.',
    images: [
      {
        url: '/images/vani-storefront.jpg',
        width: 1200,
        height: 630,
        alt: 'Vani Milk Center, Gopuvanipalem',
      },
    ],
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, catalog] = await Promise.all([
    getShopSettings(),
    getAllProductsAndCategories(),
  ]);

  const menuProducts = catalog.products.map((p) => ({
    id: p.id,
    name: p.name,
    categorySlug: p.category?.slug,
  }));

  return (
    <html lang="te" className={`${poppins.variable} ${notoTelugu.variable}`}>
      <head>
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_SUPABASE_URL} />
        )}
      </head>
      <body className="min-h-screen bg-white text-[#1F2933] antialiased selection:bg-[#EAF2FB] selection:text-[#1E5FA8]">
        <ShopSettingsProvider initialSettings={settings} initialMenuProducts={menuProducts}>
          <LanguageProvider>
            <CartProvider>
              {children}
              <AppUpdater />
            </CartProvider>
          </LanguageProvider>
        </ShopSettingsProvider>
      </body>
    </html>
  );
}

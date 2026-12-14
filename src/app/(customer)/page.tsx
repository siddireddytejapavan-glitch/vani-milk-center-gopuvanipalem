import type { Metadata } from 'next';
import React from 'react';
import dynamicImport from 'next/dynamic';
import Navbar from '@/components/customer/Navbar';
import Hero from '@/components/customer/Hero';
import TodayPriceStrip from '@/components/customer/TodayPriceStrip';
import HomeProductsSection from '@/components/customer/HomeProductsSection';
import Footer from '@/components/customer/Footer';
import CartDrawer from '@/components/customer/CartDrawer';
import FloatingWhatsApp from '@/components/customer/FloatingWhatsApp';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import { getAllProductsAndCategories, getShopSettings } from '@/lib/catalog';
import type { ProductType } from '@/components/customer/ProductCard';

const FunctionOrderForm = dynamicImport(
  () => import('@/components/customer/FunctionOrderForm')
);
const SubscriptionSection = dynamicImport(
  () => import('@/components/customer/SubscriptionSection')
);
const WhyChooseUs = dynamicImport(
  () => import('@/components/customer/WhyChooseUs')
);
const ReviewsSection = dynamicImport(
  () => import('@/components/customer/ReviewsSection')
);
const ContactSection = dynamicImport(
  () => import('@/components/customer/ContactSection')
);

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
};

export default async function HomePage() {
  const [{ products, categories }, settings] = await Promise.all([
    getAllProductsAndCategories(),
    getShopSettings(),
  ]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: settings.shopName,
    image: 'https://vani-milk-center-gopuvanipalem.vercel.app/images/vani-storefront.jpg',
    telephone: `+91-${settings.phone}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.landmark || settings.address,
      addressLocality: 'Gopuvanipalem',
      addressRegion: 'Andhra Pradesh',
      postalCode: '521002',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: settings.shopLat ?? 16.4307,
      longitude: settings.shopLng ?? 81.1167,
    },
    areaServed: 'Gopuvanipalem, Andhra Pradesh',
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
        opens: `${String(settings.openHour ?? 5).padStart(2, '0')}:00`,
        closes: `${String(settings.closeHour ?? 22).padStart(2, '0')}:00`,
      },
    ],
    hasMap: settings.googleMapsUrl,
    priceRange: '₹15 - ₹1400',
    url: 'https://vani-milk-center-gopuvanipalem.vercel.app',
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />
      <CartDrawer />
      <FloatingWhatsApp />

      <main className="flex-1">
        <Hero />
        <TodayPriceStrip />
        <HomeProductsSection
          products={products as unknown as ProductType[]}
          categories={categories}
        />
        <div className="cv-section">
          <FunctionOrderForm />
        </div>
        <div className="cv-section">
          <SubscriptionSection />
        </div>
        <div className="cv-section">
          <WhyChooseUs />
        </div>
        <div className="cv-section">
          <ReviewsSection />
        </div>
        <div className="cv-section">
          <ContactSection />
        </div>
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

import React from 'react';
import Navbar from '@/components/customer/Navbar';
import Hero from '@/components/customer/Hero';
import TodayPriceStrip from '@/components/customer/TodayPriceStrip';
import HomeProductsSection from '@/components/customer/HomeProductsSection';
import FunctionOrderForm from '@/components/customer/FunctionOrderForm';
import SubscriptionSection from '@/components/customer/SubscriptionSection';
import WhyChooseUs from '@/components/customer/WhyChooseUs';
import ReviewsSection from '@/components/customer/ReviewsSection';
import ContactSection from '@/components/customer/ContactSection';
import Footer from '@/components/customer/Footer';
import CartDrawer from '@/components/customer/CartDrawer';
import FloatingWhatsApp from '@/components/customer/FloatingWhatsApp';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import { getAllProductsAndCategories, getShopSettings } from '@/lib/catalog';
import type { ProductType } from '@/components/customer/ProductCard';

export const dynamic = 'force-dynamic';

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
        opens: '05:00',
        closes: '22:00',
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
        <FunctionOrderForm />
        <SubscriptionSection />
        <WhyChooseUs />
        <ReviewsSection />
        <ContactSection />
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

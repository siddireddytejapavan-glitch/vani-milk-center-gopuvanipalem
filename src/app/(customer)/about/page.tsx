import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'About Our Dairy | మా గురించి',
  description:
    'Family-run dairy shop in Gopuvanipalem providing fresh cow and buffalo milk, thick set curd, and function curd buckets daily.',
  alternates: { canonical: '/about' },
};
import Navbar from '@/components/customer/Navbar';
import Footer from '@/components/customer/Footer';
import FloatingWhatsApp from '@/components/customer/FloatingWhatsApp';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import CartDrawer from '@/components/customer/CartDrawer';
import AboutContent from './AboutContent';

export const revalidate = 300;

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <CartDrawer />
      <FloatingWhatsApp />

      <main className="flex-1">
        <AboutContent />
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

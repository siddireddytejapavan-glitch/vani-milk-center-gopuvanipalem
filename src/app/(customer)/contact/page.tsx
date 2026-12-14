import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Location & Directions | చిరునామా & మ్యాప్',
  description:
    'Visit Vani Milk Center, Gopuvanipalem, AP 521002. Open daily 5:00 AM to 10:00 PM. Call or WhatsApp 7995597719.',
  alternates: { canonical: '/contact' },
};
import Navbar from '@/components/customer/Navbar';
import Footer from '@/components/customer/Footer';
import FloatingWhatsApp from '@/components/customer/FloatingWhatsApp';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import CartDrawer from '@/components/customer/CartDrawer';
import ContactSection from '@/components/customer/ContactSection';
import FunctionOrderForm from '@/components/customer/FunctionOrderForm';

export const revalidate = 300;

export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <CartDrawer />
      <FloatingWhatsApp />

      <main className="flex-1">
        <ContactSection />
        <FunctionOrderForm />
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

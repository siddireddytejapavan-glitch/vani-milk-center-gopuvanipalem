import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Products & Prices | ఉత్పత్తులు & ధరలు',
  description:
    'Fresh milk, thick curd, function curd buckets (5kg, 10kg, 20kg), buttermilk, lassi, paneer, and ghee at Vani Milk Center, Gopuvanipalem.',
  alternates: { canonical: '/products' },
  openGraph: {
    title: 'Products & Prices | Vani Milk Center, Gopuvanipalem',
    description:
      'Pick pack size and see live prices for cow/buffalo milk, thick curd, curd buckets, and paneer.',
    url: '/products',
  },
};
import Navbar from '@/components/customer/Navbar';
import Footer from '@/components/customer/Footer';
import FloatingWhatsApp from '@/components/customer/FloatingWhatsApp';
import MobileBottomBar from '@/components/customer/MobileBottomBar';
import CartDrawer from '@/components/customer/CartDrawer';
import ProductsClientView from './ProductsClientView';
import ProductsPageHeader from './ProductsPageHeader';
import { getAllProductsAndCategories } from '@/lib/catalog';
import type { ProductType } from '@/components/customer/ProductCard';

export const revalidate = 60;

export default async function ProductsPage() {
  const { products, categories } = await getAllProductsAndCategories();

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <CartDrawer />
      <FloatingWhatsApp />

      <main className="flex-1 py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ProductsPageHeader />
          <ProductsClientView
            initialProducts={products as unknown as ProductType[]}
            categories={categories}
          />
        </div>
      </main>

      <Footer />
      <MobileBottomBar />
    </div>
  );
}

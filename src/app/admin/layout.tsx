import type { Metadata } from 'next';
import React from 'react';
import AdminShell from './AdminShell';

export const metadata: Metadata = {
  title: 'Admin Panel | Vani Milk Center',
  manifest: '/admin/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Vani Admin',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

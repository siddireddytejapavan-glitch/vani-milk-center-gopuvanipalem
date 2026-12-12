import React from 'react';
import ReportsView from './ReportsView';

export const dynamic = 'force-dynamic';

export default function AdminReportsPage() {
  return (
    <div className="max-w-5xl mx-auto">
      <ReportsView />
    </div>
  );
}

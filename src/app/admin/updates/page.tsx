import React from 'react';
import UpdatesManager from './UpdatesManager';

export const dynamic = 'force-dynamic';

export default function AdminUpdatesPage() {
  return (
    <div className="max-w-5xl mx-auto">
      <UpdatesManager />
    </div>
  );
}

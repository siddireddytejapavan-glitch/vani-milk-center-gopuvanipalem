import React from 'react';

export default function AdminLoading() {
  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
      <div className="h-32 rounded-3xl bg-white border border-slate-200" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-28 rounded-3xl bg-white border border-slate-200" />
        ))}
      </div>
      <div className="h-64 rounded-3xl bg-white border border-slate-200" />
    </div>
  );
}

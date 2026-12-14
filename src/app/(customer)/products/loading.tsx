import React from 'react';

export default function ProductsLoading() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      <div className="h-16 border-b border-slate-100 bg-[#FFF8E7]/60" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-9 w-64 bg-slate-100 rounded-xl" />
        <div className="h-24 bg-[#FFF8E7] rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 rounded-3xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}

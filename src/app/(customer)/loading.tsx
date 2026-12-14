import React from 'react';

export default function CustomerLoading() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      <div className="h-16 border-b border-slate-100 bg-[#FFF8E7]/60" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="h-10 w-3/4 bg-slate-100 rounded-2xl" />
            <div className="h-5 w-full bg-slate-100 rounded-xl" />
            <div className="flex gap-3 pt-2">
              <div className="h-12 w-40 bg-emerald-100 rounded-2xl" />
              <div className="h-12 w-40 bg-sky-100 rounded-2xl" />
            </div>
          </div>
          <div className="lg:col-span-6 aspect-[4/3] bg-[#FFF8E7] rounded-3xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-3xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';

/**
 * Lightweight GPU-composited milk splash backdrop with zero external animation JS.
 */
export default function HeroSplash3D() {
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <div className="animate-dairy-float absolute -top-24 -right-24 w-96 h-96 rounded-full bg-gradient-to-br from-[#EAF2FB] via-[#FFF8E7] to-white blur-2xl opacity-80" />

      <svg
        viewBox="0 0 120 120"
        className="animate-dairy-float hidden sm:block absolute bottom-6 right-8 w-24 h-24 opacity-20 text-[#1E5FA8]"
      >
        <path
          fill="currentColor"
          d="M60 12C60 12 22 52 22 76C22 97 39 112 60 112C81 112 98 97 98 76C98 52 60 12 60 12Z"
        />
      </svg>
    </div>
  );
}

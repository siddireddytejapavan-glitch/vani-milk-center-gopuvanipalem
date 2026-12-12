'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Lightweight 3D-perspective milk splash backdrop optimized for low-end mobile devices.
 */
export default function HeroSplash3D() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Soft 3D cream & milk wave */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
        animate={
          shouldReduceMotion
            ? { opacity: 1 }
            : {
                opacity: 1,
                scale: [1, 1.03, 1],
                rotateZ: [0, 1.5, 0],
              }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0.2 }
            : { duration: 7, repeat: Infinity, ease: 'easeInOut' }
        }
        className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-gradient-to-br from-[#EAF2FB] via-[#FFF8E7] to-white blur-2xl opacity-80"
      />

      {/* Floating milk droplet accent */}
      <motion.svg
        viewBox="0 0 120 120"
        className="hidden sm:block absolute bottom-6 right-8 w-24 h-24 opacity-20 text-[#1E5FA8]"
        animate={
          shouldReduceMotion
            ? undefined
            : { y: [0, -8, 0], rotateY: [0, 18, 0] }
        }
        transition={
          shouldReduceMotion
            ? undefined
            : { duration: 5, repeat: Infinity, ease: 'easeInOut' }
        }
      >
        <path
          fill="currentColor"
          d="M60 12C60 12 22 52 22 76C22 97 39 112 60 112C81 112 98 97 98 76C98 52 60 12 60 12Z"
        />
      </motion.svg>
    </div>
  );
}

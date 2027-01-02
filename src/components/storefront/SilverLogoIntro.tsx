'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';

const STORAGE_KEY = 'beronee_silver_splash_seen_v1';

/**
 * First-impression pure black splash screen showcasing the official BERONEE logo
 * with a refined metallic silver touch. Shown ONCE per browser (persisted in localStorage
 * immediately on display so refreshing never replays it).
 */
export function SilverLogoIntro() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  const dismiss = useCallback(() => {
    setFading(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    window.setTimeout(() => setVisible(false), 650);
  }, []);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      let seen = false;
      try {
        seen = Boolean(window.localStorage.getItem(STORAGE_KEY));
        if (!seen) window.localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        seen = true;
      }
      if (!seen) setVisible(true);
    }, 0);
    return () => window.clearTimeout(startTimer);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const autoTimer = window.setTimeout(dismiss, 2200);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(autoTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [visible, dismiss]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BERONEE welcome"
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#060606] text-[#E5E7EB] transition-opacity duration-700 ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle silver radial aura on pure black */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(212,216,222,0.14) 0%, rgba(12,12,12,0.92) 45%, #050505 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Official BERONEE logo with refined metallic silver touch */}
        <div
          className="relative h-24 w-36 sm:h-28 sm:w-44"
          style={{
            filter:
              'brightness(1.22) contrast(1.1) drop-shadow(0 0 18px rgba(226, 232, 240, 0.42)) drop-shadow(0 0 3px rgba(255, 255, 255, 0.65))',
          }}
        >
          <Image
            src="/images/beronee-logo-light.png"
            alt="BERONEE official signature logo"
            fill
            priority
            sizes="176px"
            className="object-contain"
          />
        </div>

        {/* Silver wordmark */}
        <p
          className="mt-6 text-xs font-medium tracking-[0.6em] sm:text-sm"
          style={{
            background: 'linear-gradient(120deg, #9ca3af 0%, #f8fafc 48%, #a1a1aa 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          BERONEE
        </p>

        <div className="mt-5 h-px w-24 bg-gradient-to-r from-transparent via-[#d4d8de]/70 to-transparent" />

        <p className="mt-5 font-editorial text-lg font-light italic tracking-[0.04em] text-[#cbd5e1]/90 sm:text-xl">
          Every Discovery Begins with the Unknown.
        </p>

        <span className="mt-10 text-[9px] uppercase tracking-[0.38em] text-[#94a3b8]/70">
          Tap anywhere to enter
        </span>
      </div>
    </div>
  );
}

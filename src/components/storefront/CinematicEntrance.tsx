'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

const DEFAULT_STORAGE_KEY = 'beronee_universe_entrance_v1';

/**
 * Full-screen Dior-style cinematic opening shown when entering the Collections universe.
 * Optional/dismissible, never blocks navigation, and clicking the logo returns home (/).
 */
export function CinematicEntrance({
  storageKey = DEFAULT_STORAGE_KEY,
  eyebrow = 'The Collection Universe',
  title = 'Every Discovery Begins with the Unknown.',
  ctaLabel = 'Enter the Universe',
}: {
  storageKey?: string;
  eyebrow?: string;
  title?: string;
  ctaLabel?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    try {
      const dismissed = window.sessionStorage.getItem(storageKey);
      if (!dismissed) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, [storageKey]);

  const enter = () => {
    setExiting(true);
    try {
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // Ignore storage errors
    }
    window.setTimeout(() => setVisible(false), 620);
  };

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') enter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Enter the BERONEE universe"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-[#171717] px-6 py-10 text-[#F1EBDD] transition-opacity duration-700 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Ambient campaign backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="/textures/adventurer.jpg"
          alt="BERONEE universe campaign backdrop"
          fill
          priority
          sizes="100vw"
          className="animate-beronee-drift object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#171717]/80 via-[#171717]/40 to-[#171717]/92" />
      </div>

      {/* Top chrome: Back to Home + Skip */}
      <div className="relative z-10 flex w-full max-w-[1440px] items-center justify-between">
        <Link
          href="/"
          className="text-[10px] uppercase tracking-[0.3em] text-[#B6A58B] transition-colors hover:text-[#F1EBDD]"
        >
          ← Home
        </Link>
        <button
          type="button"
          onClick={enter}
          className="text-[10px] uppercase tracking-[0.28em] text-[#F1EBDD]/75 transition-colors hover:text-[#F1EBDD]"
        >
          Skip →
        </button>
      </div>

      {/* Center Dior-style lockup — logo navigates to / */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <Link
          href="/"
          aria-label="BERONEE Home"
          className="relative block h-20 w-28 transition-opacity duration-300 hover:opacity-80 sm:h-24 sm:w-36"
        >
          <Image
            src="/images/beronee-logo-light.png"
            alt="BERONEE official signature logo"
            fill
            priority
            sizes="144px"
            className="object-contain"
          />
        </Link>
        <p className="mt-6 text-[10px] uppercase tracking-[0.44em] text-[#B6A58B]">
          {eyebrow}
        </p>
        <h1 className="font-editorial mt-4 max-w-2xl text-4xl font-light italic tracking-[0.01em] text-[#F1EBDD] sm:text-6xl">
          {title}
        </h1>
        <div className="mt-8 h-px w-24 bg-[#B6A58B]/60" />
        <button
          type="button"
          onClick={enter}
          className="mt-10 border border-[#F1EBDD]/75 bg-transparent px-12 py-4 text-[10px] font-medium uppercase tracking-[0.36em] text-[#F1EBDD] transition-all duration-500 hover:bg-[#F1EBDD] hover:text-[#171717]"
        >
          {ctaLabel}
        </button>
      </div>

      {/* Bottom statement */}
      <p className="relative z-10 text-[9px] uppercase tracking-[0.34em] text-[#B6A58B]/80">
        Made Once · Remembered Forever
      </p>
    </div>
  );
}

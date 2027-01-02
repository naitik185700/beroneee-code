'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  imageUrl: string;
}

export function HomeHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = slides.length;
  const current = slides[active] ?? slides[0]!;

  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, 6000);
    return () => clearInterval(timer);
  }, [paused, count]);

  const goPrev = () => setActive((prev) => (prev - 1 + count) % count);
  const goNext = () => setActive((prev) => (prev + 1) % count);

  return (
    <section
      aria-label="BERONEE featured campaigns"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative h-[92svh] min-h-[600px] max-h-[920px] w-full overflow-hidden bg-[#070707] text-[#F1EBDD]"
    >
      {/* Clean full-bleed dark campaign image */}
      <div className="absolute inset-0">
        <Image
          key={current.id}
          src={current.imageUrl}
          alt={current.title}
          fill
          priority
          sizes="100vw"
          className="object-cover brightness-[0.52] contrast-[1.08] transition-transform duration-[1400ms] ease-out"
        />
      </div>

      {/* Deep obsidian cinematic scrim so merged header & title stay razor sharp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/95 via-[#070707]/38 to-[#070707]/68"
      />

      {/* Clean ecommerce hero lockup */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-[10px] font-medium uppercase tracking-[0.34em] text-[#B6A58B]">
              {current.eyebrow}
            </p>
            <h1 className="font-editorial mt-3 text-4xl font-light leading-[1.04] tracking-[-0.015em] text-[#F1EBDD] sm:text-6xl lg:text-7xl">
              {current.title}
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#F1EBDD]/85">
              {current.subtitle}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                href={current.ctaHref}
                className="bg-[#F1EBDD] px-8 py-3.5 text-[10px] font-medium uppercase tracking-[0.28em] text-[#171717] transition-colors hover:bg-white"
              >
                {current.ctaLabel}
              </Link>
              {current.secondaryLabel && current.secondaryHref && (
                <Link
                  href={current.secondaryHref}
                  className="border border-[#F1EBDD]/65 px-7 py-3.5 text-[10px] uppercase tracking-[0.26em] text-[#F1EBDD] transition-colors hover:bg-[#F1EBDD] hover:text-[#171717]"
                >
                  {current.secondaryLabel}
                </Link>
              )}
            </div>
          </div>

          {/* Slide controls */}
          {count > 1 && (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="flex h-9 w-9 items-center justify-center border border-[#F1EBDD]/35 text-[#F1EBDD] transition-colors hover:bg-[#F1EBDD] hover:text-[#171717]"
              >
                ←
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="flex h-9 w-9 items-center justify-center border border-[#F1EBDD]/35 text-[#F1EBDD] transition-colors hover:bg-[#F1EBDD] hover:text-[#171717]"
              >
                →
              </button>
              <div className="ml-1 flex items-center gap-2" role="tablist" aria-label="Campaign slides">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === active}
                    aria-label={`Slide ${idx + 1}: ${s.title}`}
                    onClick={() => setActive(idx)}
                    className={`h-0.5 transition-all duration-300 ${
                      idx === active ? 'w-10 bg-[#F1EBDD]' : 'w-4 bg-[#F1EBDD]/40 hover:bg-[#B6A58B]'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

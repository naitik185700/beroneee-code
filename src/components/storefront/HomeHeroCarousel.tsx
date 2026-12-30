'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FabricRollExperience } from '@/components/fabric/FabricRollExperience';

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl?: string;
  mode: '3d' | 'editorial';
}

export function HomeHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [rollProgress, setRollProgress] = useState(0.2);

  const count = slides.length;
  const current = slides[active] ?? slides[0]!;

  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, 8000);
    return () => clearInterval(timer);
  }, [paused, count]);

  return (
    <section
      aria-label="BERONEE campaign hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative h-[88svh] min-h-[580px] max-h-[920px] w-full overflow-hidden bg-[#171717] text-[#F1EBDD]"
    >
      {/* Visual Background */}
      {current.mode === '3d' ? (
        <div className="absolute inset-0">
          <FabricRollExperience
            frontTextureUrl="/textures/adventurer.jpg"
            backTextureUrl="/textures/linen-back.jpg"
            underlayerTextureUrl="/textures/historian.jpg"
            progress={rollProgress}
            curlRadius={0.22}
            axisAngle={14}
            rippleStrength={0.62}
            enableDrag={true}
            onProgressChange={setRollProgress}
          />
        </div>
      ) : (
        <div className="absolute inset-0">
          <Image
            key={current.id}
            src={current.imageUrl ?? '/textures/adventurer.jpg'}
            alt={current.title}
            fill
            priority
            sizes="100vw"
            className="animate-beronee-drift object-cover"
          />
        </div>
      )}

      {/* Restrained editorial scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171717]/85 via-[#171717]/25 to-[#171717]/20"
      />

      {/* Minimal editorial text lockup */}
      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="pointer-events-auto flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div className="max-w-3xl">
            <p className="text-[10px] uppercase tracking-[0.38em] text-[#B6A58B]">
              {current.eyebrow}
            </p>
            <h1 className="font-editorial mt-4 text-5xl font-light leading-[0.98] tracking-[-0.02em] text-[#F1EBDD] sm:text-7xl lg:text-[5.2rem]">
              {current.title}
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#F1EBDD]/82">
              {current.subtitle}
            </p>
            <div className="mt-8">
              <Link
                href={current.ctaHref}
                className="editorial-link text-[10px] font-medium uppercase tracking-[0.32em] text-[#F1EBDD] hover:text-[#B6A58B]"
              >
                {current.ctaLabel} →
              </Link>
            </div>
          </div>

          {/* Quiet slide index */}
          {count > 1 && (
            <div className="flex items-center gap-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#B6A58B]">
                {String(active + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-2" role="tablist" aria-label="Campaign slides">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === active}
                    aria-label={`Slide ${idx + 1}: ${s.title}`}
                    onClick={() => setActive(idx)}
                    className={`h-px transition-all duration-500 ${
                      idx === active ? 'w-12 bg-[#F1EBDD]' : 'w-5 bg-[#F1EBDD]/35 hover:bg-[#B6A58B]'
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

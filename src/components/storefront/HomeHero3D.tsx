'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FabricRollExperience } from '@/components/fabric/FabricRollExperience';

export function HomeHero3D({
  heading,
  description,
  ctaLabel,
  ctaHref,
}: {
  heading: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
}) {
  const [progress, setProgress] = useState(0.28);

  return (
    <section className="relative h-[86svh] min-h-[580px] w-full overflow-hidden bg-black text-white">
      <div className="absolute inset-0">
        <FabricRollExperience
          frontTextureUrl="/textures/adventurer.jpg"
          backTextureUrl="/textures/linen-back.jpg"
          underlayerTextureUrl="/textures/historian.jpg"
          progress={progress}
          curlRadius={0.23}
          axisAngle={16}
          rippleStrength={0.85}
          enableDrag={true}
          onProgressChange={setProgress}
        />
      </div>

      {/* Subtle monochrome legibility gradient on left edge only */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent"
      />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-between px-4 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center justify-between">
          <div className="relative h-14 w-20">
            <Image src="/images/beronee-logo-light.png" alt="BERONEE signature logo" fill sizes="80px" className="object-contain object-left" priority />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-white/75">
            Drag fabric · {Math.round(progress * 100)}%
          </span>
        </div>

        <div className="pointer-events-auto max-w-2xl">
          <p className="text-[10px] uppercase tracking-[0.34em] text-[#e5e5e5]">
            Handcrafted Luxury House
          </p>
          <h1 className="font-editorial mt-4 text-5xl font-light leading-[0.98] tracking-[-0.02em] text-white sm:text-7xl">
            {heading}
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-[#e5e5e5]">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href={ctaHref}
              className="bg-white px-7 py-3.5 text-[10px] font-medium uppercase tracking-[0.26em] text-black transition-colors hover:bg-[#e5e5e5]"
            >
              {ctaLabel}
            </Link>
            <Link
              href="/fabric-roll-demo"
              className="border border-white/50 px-7 py-3.5 text-[10px] uppercase tracking-[0.26em] text-white transition-colors hover:bg-white hover:text-black"
            >
              Full 3D Fabric Study
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

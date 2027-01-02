import Image from 'next/image';
import { ArchivalBanner } from '@/components/edition/ArchivalBanner';

export interface CollectionHeroProps {
  name: string;
  subtitle?: string | null;
  storyIntro?: string | null;
  inspiration?: string | null;
  environment?: string | null;
  editionLabel?: string | null;
  bannerUrl?: string | null;
  isArchived?: boolean;
  isFictionalNote?: string | null;
}

export function CollectionHero({
  name,
  subtitle,
  storyIntro,
  inspiration,
  environment,
  editionLabel,
  bannerUrl,
  isArchived = false,
  isFictionalNote,
}: CollectionHeroProps) {
  return (
    <section className="relative min-h-[90svh] w-full overflow-hidden bg-[#070707] text-[#F1EBDD]">
      {bannerUrl && (
        <div className="pointer-events-none absolute inset-0">
          <Image
            src={bannerUrl}
            alt={`${name} campaign visual`}
            fill
            priority
            sizes="100vw"
            className="animate-beronee-drift object-cover opacity-85 brightness-[0.9] contrast-[1.06]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070707]/80 via-[#070707]/18 to-[#070707]/42" />
        </div>
      )}

      <div className="relative z-10 mx-auto flex min-h-[90svh] max-w-[1440px] flex-col justify-end px-4 pb-20 pt-36 sm:px-8 sm:pb-24">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-[#B6A58B]">
            <span>{editionLabel ?? 'BERONEE Edition'}</span>
            {inspiration && (
              <>
                <span className="opacity-40">·</span>
                <span>{inspiration}</span>
              </>
            )}
            {isArchived && (
              <span className="border border-[#B6A58B]/60 px-2.5 py-0.5 text-[#F1EBDD]">
                Archived World
              </span>
            )}
          </div>

          <h1 className="font-editorial mt-4 text-5xl font-light leading-[0.98] tracking-[-0.02em] text-[#F1EBDD] sm:text-7xl lg:text-8xl">
            {name}
          </h1>

          {subtitle && (
            <p className="font-editorial mt-4 text-2xl font-light italic text-[#B6A58B] sm:text-3xl">
              {subtitle}
            </p>
          )}

          {storyIntro && (
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#F1EBDD]/85">
              {storyIntro}
            </p>
          )}

          {environment && (
            <p className="mt-5 text-[10px] uppercase tracking-[0.26em] text-[#B6A58B]/80">
              Setting — {environment}
            </p>
          )}

          {isFictionalNote && (
            <p className="mt-4 max-w-xl border-l border-[#B6A58B]/50 pl-3 text-[11px] italic text-[#F1EBDD]/65">
              {isFictionalNote}
            </p>
          )}
        </div>

        {isArchived && (
          <div className="mt-10 max-w-xl">
            <ArchivalBanner
              dark
              title="Archived Collection"
              message="This edition has entered the permanent BERONEE archive. Its story and garments remain preserved for viewing, and will not return to production."
            />
          </div>
        )}
      </div>
    </section>
  );
}

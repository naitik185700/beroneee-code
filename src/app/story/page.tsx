import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const metadata: Metadata = {
  title: 'Our World',
  description: 'The story, philosophy, and permanence behind BERONEE.',
  alternates: { canonical: '/story' },
};

export default function StoryPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader overlayHero />
      <main>
        <section className="relative min-h-[62svh] overflow-hidden bg-[#171717] text-[#F1EBDD]">
          <Image src="/images/story/scene-courtyard-manga.jpg" alt="BERONEE manga-style campaign" fill priority sizes="100vw" className="object-cover opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#171717] via-[#171717]/40 to-transparent" />
          <div className="relative z-10 mx-auto flex min-h-[62svh] max-w-[1440px] flex-col justify-end px-4 pb-16 pt-28 sm:px-8">
            <p className="text-[10px] uppercase tracking-[0.36em] text-[#B6A58B]">Our World</p>
            <h1 className="font-editorial mt-4 max-w-4xl text-5xl font-light leading-[1.04] sm:text-7xl">
              Not everything is meant to be known.
            </h1>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1440px] grid-cols-1 gap-12 px-4 py-24 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-[10px] uppercase tracking-[0.32em] text-[#88745F]">Manifesto</p>
          </div>
          <div className="space-y-6 text-sm leading-[1.95] text-[#524A42] lg:col-span-8">
            <p className="font-editorial text-3xl font-light leading-snug text-[#171717] sm:text-4xl">
              Some stories disappear. Some are forgotten. Some wait to be discovered again.
            </p>
            <p>
              BERONEE is built around a quiet refusal: we do not chase endless seasonal drops or automatic restocks. Each collection begins as an independent creative world — informed by atmosphere, imagination, folklore, and human narrative.
            </p>
            <p>
              Every garment carries a permanent identity and a finite production run. When an edition reaches zero, it is archived forever. The story remains, the photographs remain, and the piece itself is remembered as it was created.
            </p>
            <div className="pt-4">
              <Link href="/collections" className="editorial-link text-[10px] font-medium uppercase tracking-[0.3em] text-[#171717] hover:text-[#88745F]">
                Explore the Collections →
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

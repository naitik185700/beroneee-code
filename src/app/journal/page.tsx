import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'The Journal',
  description: 'Editorial essays on folklore, world building, creative research, and limited-edition fashion.',
  alternates: { canonical: '/journal' },
};

const ENTRIES = [
  {
    slug: 'on-silence-shadow-and-linen',
    category: 'Creative Direction',
    title: 'On Silence, Shadow & Handwoven Linen',
    excerpt: 'Why quiet silhouettes carry greater permanence than fleeting ornament.',
    image: '/images/story/scene-jaipur-arch.jpg',
    note: 'Editorial Preview',
  },
  {
    slug: 'notes-from-the-archive',
    category: 'World Building',
    title: 'Notes from the Archive: Inventing a Story Universe',
    excerpt: 'How fictional chapters, graphic-novel frames, and garments inform one another.',
    image: '/images/story/scene-courtyard-manga.jpg',
    note: 'Editorial Preview',
  },
  {
    slug: 'why-we-archive-sold-out-editions',
    category: 'Philosophy',
    title: 'Why We Archive Every Sold-Out Edition',
    excerpt: 'Permanence, restraint, and honoring the original finite production run.',
    image: '/images/story/scene-desert.jpg',
    note: 'Editorial Preview',
  },
];

export default function JournalPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-4 py-20 sm:px-8 sm:py-28">
        <div className="border-b border-[#88745F]/25 pb-12">
          <p className="text-[10px] uppercase tracking-[0.36em] text-[#88745F]">The Journal</p>
          <h1 className="font-editorial mt-4 text-5xl font-light sm:text-7xl">
            Folklore, Research &amp; Notes
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-[1.85] text-[#524A42]">
            An independent publication documenting the atmosphere, creative research, and fictional narratives behind each BERONEE edition.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-10 md:grid-cols-3">
          {ENTRIES.map((e) => (
            <article key={e.slug} className="group flex flex-col border border-[#88745F]/25 bg-[#FAF7F0]">
              <div className="relative aspect-[4/3] overflow-hidden">
                <Image src={e.image} alt={e.title} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition-transform duration-1000 group-hover:scale-[1.03]" />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <p className="text-[9px] uppercase tracking-[0.3em] text-[#88745F]">
                  {e.category} · {e.note}
                </p>
                <h2 className="font-editorial mt-3 text-2xl font-light leading-snug">{e.title}</h2>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-[#524A42]">{e.excerpt}</p>
                <Link href="/collections" className="editorial-link mt-6 self-start text-[10px] uppercase tracking-[0.26em] text-[#171717] hover:text-[#88745F]">
                  Explore Collections →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

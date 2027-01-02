import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { CinematicEntrance } from '@/components/storefront/CinematicEntrance';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Collections',
  description: 'Explore active and archived BERONEE story worlds and limited-edition clothing collections.',
  alternates: { canonical: '/collections' },
};

const FALLBACK_IMAGES = [
  '/images/collections/signature-hero.jpg',
  '/images/collections/handcrafted-essentials.jpg',
  '/images/collections/limited-edition.jpg',
];

export default async function CollectionsIndexPage() {
  const collections = await prisma.collection
    .findMany({
      where: { status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
      orderBy: [{ status: 'asc' }, { sortOrder: 'asc' }],
      include: { _count: { select: { products: true } } },
    })
    .catch(() => []);

  const active = collections.filter((c) => c.status === 'PUBLISHED');
  const archived = collections.filter((c) => c.status === 'ARCHIVED');

  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <CinematicEntrance
        storageKey="beronee_universe_collections_v1"
        eyebrow="The Collection Universe"
        title="Every Discovery Begins with the Unknown."
        ctaLabel="Enter the Universe"
      />
      <SiteHeader />

      <main className="mx-auto max-w-[1440px] px-4 py-20 sm:px-8 sm:py-28">
        <div className="border-b border-[#88745F]/25 pb-12">
          <p className="text-[10px] uppercase tracking-[0.36em] text-[#88745F]">
            The Collection Universe
          </p>
          <h1 className="font-editorial mt-4 text-5xl font-light leading-[1.02] sm:text-7xl">
            Every Collection Is a World
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-[1.85] text-[#524A42]">
            BERONEE releases clothing in finite, story-driven editions. Once an edition sells out, it moves permanently into the archive — preserved for its story, never restocked.
          </p>
          <div className="mt-8 flex flex-wrap gap-6 text-[10px] uppercase tracking-[0.26em]">
            <Link href="/collections/all" className="editorial-link text-[#171717] hover:text-[#88745F]">
              Shop Full Catalogue →
            </Link>
            <Link href="/collections/archive" className="editorial-link text-[#88745F] hover:text-[#171717]">
              Permanent Archive →
            </Link>
          </div>
        </div>

        {/* Active Worlds */}
        <section className="mt-16">
          <p className="text-[10px] uppercase tracking-[0.32em] text-[#88745F]">Active Editions</p>
          <div className="mt-8 space-y-16">
            {active.map((c, idx) => (
              <article
                key={c.id}
                className="grid grid-cols-1 gap-8 border-b border-[#88745F]/20 pb-16 lg:grid-cols-12 lg:items-center"
              >
                <Link
                  href={`/collections/${c.slug}`}
                  className={`group relative block aspect-[16/10] w-full overflow-hidden border border-[#88745F]/25 lg:col-span-7 ${
                    idx % 2 === 1 ? 'lg:order-2' : ''
                  }`}
                >
                  <Image
                    src={c.bannerUrl ?? FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length]!}
                    alt={c.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    className="object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.03]"
                  />
                </Link>
                <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-1 lg:pr-8' : 'lg:pl-8'}`}>
                  <p className="text-[10px] uppercase tracking-[0.3em] text-[#88745F]">
                    Edition 0{idx + 1} · {c._count.products} Pieces
                  </p>
                  <h2 className="font-editorial mt-3 text-4xl font-light sm:text-5xl">{c.name}</h2>
                  <p className="mt-4 text-sm leading-[1.85] text-[#524A42]">
                    {c.description ?? 'An independent narrative edition from the BERONEE house.'}
                  </p>
                  <Link
                    href={`/collections/${c.slug}`}
                    className="editorial-link mt-8 text-[10px] font-medium uppercase tracking-[0.3em] text-[#171717] hover:text-[#88745F]"
                  >
                    Discover the Story →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Archived Worlds */}
        {archived.length > 0 && (
          <section className="mt-24">
            <p className="text-[10px] uppercase tracking-[0.32em] text-[#88745F]">Permanent Archive</p>
            <h2 className="font-editorial mt-2 text-3xl font-light sm:text-4xl">Closed Editions</h2>
            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
              {archived.map((c, idx) => (
                <Link key={c.id} href={`/collections/${c.slug}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden border border-[#88745F]/25 bg-[#171717]">
                    <Image
                      src={c.bannerUrl ?? FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length]!}
                      alt={c.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover opacity-75 grayscale-[35%] transition-transform duration-1000 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-3 top-3 bg-[#171717] px-2.5 py-1 text-[9px] uppercase tracking-[0.24em] text-[#B6A58B]">
                      Archived
                    </span>
                  </div>
                  <h3 className="font-editorial mt-3 text-2xl font-light">{c.name}</h3>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

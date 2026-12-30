import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { HomeHeroCarousel, type HeroSlide } from '@/components/storefront/HomeHeroCarousel';
import { ProductCard } from '@/components/storefront/ProductCard';
import { JsonLd } from '@/components/seo/JsonLd';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [heroBlock, collections, products] = await Promise.all([
    prisma.contentBlock.findFirst({ where: { key: 'home.hero', status: 'PUBLISHED' } }).catch(() => null),
    prisma.collection
      .findMany({
        where: { status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
        orderBy: [{ status: 'asc' }, { sortOrder: 'asc' }],
        take: 4,
      })
      .catch(() => []),
    prisma.product
      .findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        take: 4,
      })
      .catch(() => []),
  ]);

  const hero = (heroBlock?.data as { heading?: string; description?: string; ctaLabel?: string; ctaHref?: string } | null) ?? {};

  const heroSlides: HeroSlide[] = [
    {
      id: 'hero-3d-main',
      eyebrow: 'BERONEE — Maison de Création',
      title: hero.heading ?? 'Every Discovery Begins with the Unknown.',
      subtitle:
        hero.description ??
        'A luxury fashion house where every collection unfolds as an original story world. Made once. Remembered forever.',
      ctaLabel: 'Explore the Collections',
      ctaHref: '/collections',
      mode: '3d',
    },
    ...collections.slice(0, 2).map((c, idx) => ({
      id: `col-${c.id}`,
      eyebrow: c.status === 'ARCHIVED' ? 'Archived World' : `Chapter 0${idx + 1} · Active Edition`,
      title: c.name,
      subtitle: c.description ?? 'An independent artistic production crafted in limited quantities.',
      ctaLabel: 'Discover the Story',
      ctaHref: `/collections/${c.slug}`,
      imageUrl: c.bannerUrl ?? (idx === 0 ? '/textures/historian.jpg' : '/textures/linen-back.jpg'),
      mode: 'editorial' as const,
    })),
  ];

  const fallbackImages = ['/textures/adventurer.jpg', '/textures/historian.jpg', '/textures/linen-back.jpg'];

  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'BERONEE',
          slogan: 'Every Discovery Begins with the Unknown.',
          url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002',
          logo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002'}/images/beronee-logo-dark.png`,
        }}
      />

      <SiteHeader />

      <main>
        {/* Full-Bleed Dior-Style Campaign Hero */}
        <HomeHeroCarousel slides={heroSlides} />

        {/* Centered Editorial Manifesto */}
        <section id="world" className="bg-[#F1EBDD] px-4 py-28 text-center text-[#171717] sm:px-8 sm:py-36">
          <div className="mx-auto max-w-3xl">
            <p className="text-[10px] uppercase tracking-[0.4em] text-[#88745F]">
              The House of BERONEE
            </p>
            <h2 className="font-editorial mt-6 text-4xl font-light leading-[1.12] sm:text-6xl">
              Not everything is meant to be known.
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-sm leading-[1.95] text-[#524A42]">
              Some stories disappear. Some are forgotten. Some wait to be discovered again. Every BERONEE collection is released as a finite world — when it sells out, it enters the archive forever.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-8">
              <Link
                href="/collections"
                className="border border-[#171717] bg-[#171717] px-9 py-3.5 text-[10px] uppercase tracking-[0.3em] text-[#F1EBDD] transition-colors hover:bg-transparent hover:text-[#171717]"
              >
                All Collections
              </Link>
              <Link
                href="/story"
                className="editorial-link text-[10px] uppercase tracking-[0.3em] text-[#171717] hover:text-[#88745F]"
              >
                Our Story
              </Link>
            </div>
          </div>
        </section>

        {/* Full-Bleed Edge-to-Edge Campaign Diptych (Dior Flagship Aesthetic) */}
        <section aria-label="Featured Campaigns" className="grid grid-cols-1 md:grid-cols-2">
          {collections.slice(0, 2).map((c, idx) => (
            <Link
              key={c.id}
              href={`/collections/${c.slug}`}
              className="group relative block aspect-[4/5] overflow-hidden bg-[#171717] md:aspect-[5/6]"
            >
              <Image
                src={c.bannerUrl ?? fallbackImages[idx % fallbackImages.length]!}
                alt={c.name}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/80 via-[#171717]/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-8 text-center text-[#F1EBDD] sm:p-12">
                <p className="text-[9px] uppercase tracking-[0.38em] text-[#B6A58B]">
                  {c.status === 'ARCHIVED' ? 'Archived Edition' : `Edition 0${idx + 1}`}
                </p>
                <h3 className="font-editorial mt-3 text-4xl font-light sm:text-5xl">
                  {c.name}
                </h3>
                <span className="editorial-link mt-5 text-[10px] uppercase tracking-[0.32em] text-[#F1EBDD]">
                  Discover the Story
                </span>
              </div>
            </Link>
          ))}
        </section>

        {/* Full-Width Single Cinematic Feature Banner */}
        <section className="relative flex min-h-[70svh] items-center justify-center overflow-hidden bg-[#171717] px-4 py-24 text-center text-[#F1EBDD] sm:px-8">
          <Image
            src="/textures/linen-back.jpg"
            alt="BERONEE Atelier weave study"
            fill
            sizes="100vw"
            className="animate-beronee-drift object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-[#171717]/45" />
          <div className="relative z-10 mx-auto max-w-2xl">
            <p className="text-[10px] uppercase tracking-[0.4em] text-[#B6A58B]">
              Atelier &amp; Craftsmanship
            </p>
            <h2 className="font-editorial mt-4 text-5xl font-light leading-[1.06] sm:text-7xl">
              Made Once.
              <br />
              Remembered Forever.
            </h2>
            <p className="mx-auto mt-6 max-w-lg text-sm leading-[1.9] text-[#F1EBDD]/82">
              Explore the physical grain, drape, and shadow of our textiles inside the interactive 3D fabric study.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-8">
              <Link
                href="/fabric-roll-demo"
                className="border border-[#F1EBDD]/80 px-9 py-3.5 text-[10px] uppercase tracking-[0.32em] text-[#F1EBDD] transition-colors hover:bg-[#F1EBDD] hover:text-[#171717]"
              >
                Open 3D Study
              </Link>
              <Link
                href="/craftsmanship"
                className="editorial-link text-[10px] uppercase tracking-[0.3em] text-[#F1EBDD] hover:text-[#B6A58B]"
              >
                The Atelier
              </Link>
            </div>
          </div>
        </section>

        {/* Curated Editions Row */}
        {products.length > 0 && (
          <section className="bg-[#F7F3EA] px-4 py-24 text-[#171717] sm:px-8 sm:py-32">
            <div className="mx-auto max-w-[1440px]">
              <div className="mb-14 text-center">
                <p className="text-[10px] uppercase tracking-[0.38em] text-[#88745F]">
                  Limited Editions
                </p>
                <h2 className="font-editorial mt-3 text-4xl font-light sm:text-5xl">
                  Current Silhouettes
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-8">
                {products.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={{
                      id: p.id,
                      name: p.name,
                      slug: p.slug,
                      basePrice: p.basePrice.toString(),
                      salePrice: p.salePrice?.toString() ?? null,
                      image: p.images[0]?.url ?? null,
                      isLimited: p.isLimited,
                    }}
                  />
                ))}
              </div>

              <div className="mt-14 text-center">
                <Link
                  href="/collections/all"
                  className="editorial-link text-[10px] uppercase tracking-[0.32em] text-[#171717] hover:text-[#88745F]"
                >
                  View All Editions →
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* The Journal Triptych */}
        <section className="bg-[#F1EBDD] px-4 py-24 text-[#171717] sm:px-8 sm:py-32">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-14 flex flex-col items-center justify-between gap-4 border-b border-[#88745F]/25 pb-6 text-center sm:flex-row sm:text-left">
              <div>
                <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">The Journal</p>
                <h2 className="font-editorial mt-2 text-4xl font-light sm:text-5xl">
                  Folklore, Research &amp; Notes
                </h2>
              </div>
              <Link
                href="/journal"
                className="editorial-link text-[10px] uppercase tracking-[0.28em] text-[#171717] hover:text-[#88745F]"
              >
                Read the Journal →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {[
                {
                  category: 'Creative Direction',
                  title: 'On Silence, Shadow & Handwoven Linen',
                  image: '/textures/linen-back.jpg',
                },
                {
                  category: 'World Building',
                  title: 'Notes from the Archive: Inventing a Story Universe',
                  image: '/textures/historian.jpg',
                },
                {
                  category: 'Philosophy',
                  title: 'Why We Archive Every Sold-Out Edition',
                  image: '/textures/adventurer.jpg',
                },
              ].map((entry) => (
                <Link key={entry.title} href="/journal" className="group block text-center">
                  <div className="relative aspect-[4/3] overflow-hidden border border-[#88745F]/25 bg-[#E6DDD0]">
                    <Image
                      src={entry.image}
                      alt={entry.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-[1100ms] group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="mt-5 text-[9px] uppercase tracking-[0.32em] text-[#88745F]">
                    {entry.category}
                  </p>
                  <h3 className="font-editorial mt-2 text-2xl font-light leading-snug text-[#171717] group-hover:text-[#88745F]">
                    {entry.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

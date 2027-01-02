import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { ProductCard } from '@/components/storefront/ProductCard';
import { JsonLd } from '@/components/seo/JsonLd';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [collections, products, categories] = await Promise.all([
    prisma.collection
      .findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: [{ sortOrder: 'asc' }],
        take: 1,
      })
      .catch(() => []),
    prisma.product
      .findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        include: {
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          edition: { select: { editionCode: true, totalQuantity: true, soldQuantity: true, lifecycleStatus: true } },
        },
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        take: 8,
      })
      .catch(() => []),
    prisma.category
      .findMany({ where: { isActive: true, deletedAt: null }, orderBy: { sortOrder: 'asc' }, take: 4 })
      .catch(() => []),
  ]);

  const primaryCollection = collections[0] ?? null;
  const colSlug = primaryCollection?.slug ?? 'the-meaning-of-unknown';
  const colName = primaryCollection?.name ?? 'The Meaning of Unknown';
  const colBanner = primaryCollection?.bannerUrl ?? '/images/story/scene-rajasthan-fort.jpg';

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#111111]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'BERONEE',
          slogan: 'Every Discovery Begins with the Unknown.',
          url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
          logo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/images/beronee-logo-dark.png`,
        }}
      />

      {/* Accessibility skip links (Dior structural standard) */}
      <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:left-4 focus-within:top-4 focus-within:z-[60] focus-within:flex focus-within:gap-3">
        <a href="#main" className="bg-[#0b0b0b] px-4 py-2 text-xs text-white">Go to the content</a>
        <a href="#footer" className="bg-[#0b0b0b] px-4 py-2 text-xs text-white">Go to the footer</a>
      </div>

      {/* Merged Transparent-to-Obsidian Header */}
      <SiteHeader overlayHero />

      <main id="main">
        {/* 1. Full-Bleed Opening Campaign Banner (Dior hero rhythm) */}
        <section className="relative flex h-[92svh] min-h-[620px] max-h-[960px] w-full items-end justify-center overflow-hidden bg-[#070707] text-center text-[#F1EBDD]">
          <Image
            src="/images/story/scene-courtyard-manga.jpg"
            alt="BERONEE — Every Discovery Begins with the Unknown"
            fill
            priority
            sizes="100vw"
            className="object-cover brightness-[0.95] contrast-[1.04]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/72 via-[#070707]/10 to-[#070707]/38"
          />
          <div className="relative z-10 mx-auto max-w-3xl px-6 pb-16 sm:pb-20">
            <p className="text-[10px] font-medium uppercase tracking-[0.38em] text-[#cbd5e1]">
              BERONEE · Collection I
            </p>
            <h1 className="font-editorial mt-3 text-5xl font-light leading-[1.02] tracking-[-0.015em] text-white sm:text-7xl">
              {colName}
            </h1>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#e5e7eb]/90">
              From the Rajasthani expression “Bero Koni” — handcrafted editions released once and remembered forever.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-8">
              <Link
                href={`/collections/${colSlug}`}
                className="border-b border-white pb-1 text-[11px] font-medium uppercase tracking-[0.28em] text-white transition-opacity hover:opacity-75"
              >
                Explore
              </Link>
              <Link
                href="/collections/all"
                className="border-b border-white/60 pb-1 text-[11px] uppercase tracking-[0.28em] text-[#e5e7eb] transition-colors hover:border-white hover:text-white"
              >
                Discover All
              </Link>
            </div>
          </div>
        </section>

        {/* 2. Twin Editorial Campaign Split (Dior 50/50 cards) */}
        <section aria-label="Featured Paths" className="grid grid-cols-1 md:grid-cols-2">
          <Link
            href="/collections/all"
            className="group relative block aspect-[4/5] overflow-hidden bg-[#111111] md:aspect-[1/1]"
          >
            <Image
              src={products[0]?.images[0]?.url ?? '/images/products/atlas-wool-coat.jpg'}
              alt="Shop BERONEE Limited Editions"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070707]/80 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-center text-white">
              <p className="text-[10px] uppercase tracking-[0.3em] text-[#cbd5e1]">Limited Editions</p>
              <h2 className="font-editorial mt-2 text-3xl font-light sm:text-4xl">The Wardrobe</h2>
              <span className="mt-4 inline-block border-b border-white pb-1 text-[10px] uppercase tracking-[0.28em]">
                Discover
              </span>
            </div>
          </Link>

          <Link
            href={`/collections/${colSlug}`}
            className="group relative block aspect-[4/5] overflow-hidden bg-[#111111] md:aspect-[1/1]"
          >
            <Image
              src="/images/story/char-adventurer.jpg"
              alt="Episode 01 — Characters of The Meaning of Unknown"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070707]/80 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-center text-white">
              <p className="text-[10px] uppercase tracking-[0.3em] text-[#cbd5e1]">Episode 01 · Comic Story</p>
              <h2 className="font-editorial mt-2 text-3xl font-light sm:text-4xl">Meet the Characters</h2>
              <span className="mt-4 inline-block border-b border-white pb-1 text-[10px] uppercase tracking-[0.28em]">
                Discover
              </span>
            </div>
          </Link>
        </section>

        {/* 3. Centered Product Showcase ("Signature Pieces" — Dior "Little Luxuries" rhythm) */}
        <section className="bg-white px-4 py-20 text-[#111111] sm:px-8 sm:py-28">
          <div className="mx-auto max-w-[1440px]">
            <div className="text-center">
              <h2 className="font-editorial text-4xl font-light sm:text-5xl">Signature Pieces</h2>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[10px] uppercase tracking-[0.26em] text-[#524A42]">
                <Link href="/collections/all" className="border-b border-[#111111] pb-0.5 text-[#111111]">
                  All Pieces
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/collections/all?category=${encodeURIComponent(cat.slug)}`}
                    className="transition-colors hover:text-[#111111]"
                  >
                    {cat.name}
                  </Link>
                ))}
                <Link href="/collections/limited-edition" className="transition-colors hover:text-[#111111]">
                  Limited Edition
                </Link>
              </div>
            </div>

            {products.length > 0 && (
              <div className="mt-14 grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-7">
                {products.slice(0, 4).map((p) => (
                  <ProductCard
                    key={p.id}
                    product={{
                      id: p.id,
                      name: p.name,
                      slug: p.slug,
                      basePrice: p.basePrice.toString(),
                      salePrice: p.salePrice?.toString() ?? null,
                      image: p.images[0]?.url ?? null,
                      isNewArrival: p.isNewArrival,
                      isBestSeller: p.isBestSeller,
                      isLimited: Boolean(p.isLimited || p.edition),
                      isSoldOut: Boolean(p.isSoldOut || (p.edition && p.edition.lifecycleStatus !== 'PUBLISHED')),
                      editionIdentifier: p.edition?.editionCode ?? p.editionIdentifier,
                      originalEditionQuantity: p.edition?.totalQuantity ?? p.originalEditionQuantity,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. Full-Bleed Animated / Illustrated Story Film Banner (Dior "Short Film" rhythm) */}
        <section className="relative flex min-h-[78svh] items-end justify-center overflow-hidden bg-[#070707] px-6 py-20 text-center text-white">
          <Image
            src="/images/story/scene-jaipur-arch.jpg"
            alt="Episode 01 — The Meaning of Unknown illustrated story"
            fill
            sizes="100vw"
            className="object-cover brightness-[0.88] contrast-[1.05]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/75 via-[#070707]/15 to-transparent"
          />
          <div className="relative z-10 max-w-2xl">
            <p className="text-[10px] uppercase tracking-[0.34em] text-[#cbd5e1]">
              Episode 01 · The Illustrated Story
            </p>
            <h2 className="font-editorial mt-3 text-4xl font-light leading-[1.06] sm:text-6xl">
              The Meaning of Unknown
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#e5e7eb]/90">
              In the golden deserts of Rajasthan, a traveller with no map encounters an elder whose two simple words — “Bero Koni” — awaken an unseen alter ego and uncover the name BERONEE.
            </p>
            <Link
              href={`/collections/${colSlug}`}
              className="mt-8 inline-block border-b border-white pb-1 text-[11px] font-medium uppercase tracking-[0.28em] text-white transition-opacity hover:opacity-75"
            >
              Discover the Story
            </Link>
          </div>
        </section>

        {/* 5. Full-Bleed Discovery Collection Feature */}
        <section className="relative flex min-h-[72svh] items-end justify-center overflow-hidden bg-[#0c0c0c] px-6 py-20 text-center text-white">
          <Image
            src={colBanner}
            alt="BERONEE Discovery Collection — Rajasthan"
            fill
            sizes="100vw"
            className="object-cover brightness-[0.88] contrast-[1.05]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/72 via-[#070707]/12 to-transparent"
          />
          <div className="relative z-10 max-w-xl">
            <p className="text-[10px] uppercase tracking-[0.34em] text-[#cbd5e1]">
              The Discovery Collection
            </p>
            <h2 className="font-editorial mt-3 text-4xl font-light sm:text-6xl">
              Made Once. Never Repeated.
            </h2>
            <p className="mx-auto mt-4 text-sm leading-relaxed text-[#e5e7eb]/85">
              Finite editions crafted with quiet proportion and permanent serial identity.
            </p>
            <Link
              href="/collections/all"
              className="mt-7 inline-block border-b border-white pb-1 text-[11px] uppercase tracking-[0.28em] text-white hover:opacity-75"
            >
              Discover
            </Link>
          </div>
        </section>

        {/* 6. Twin Full-Bleed Banners (Dior "Cruise / Spring" rhythm) */}
        <section aria-label="Atelier and Archive" className="grid grid-cols-1 md:grid-cols-2">
          <Link
            href="/craftsmanship"
            className="group relative block aspect-[4/5] overflow-hidden bg-[#0c0c0c] md:aspect-[5/4]"
          >
            <Image
              src="/images/story/char-historian.jpg"
              alt="Acharya Dev — The Historian & BERONEE Atelier"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070707]/85 via-[#070707]/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-center text-white">
              <h2 className="font-editorial text-3xl font-light sm:text-4xl">The Atelier</h2>
              <span className="mt-4 inline-block border-b border-white pb-1 text-[10px] uppercase tracking-[0.28em]">
                Discover
              </span>
            </div>
          </Link>

          <Link
            href="/archive"
            className="group relative block aspect-[4/5] overflow-hidden bg-[#0c0c0c] md:aspect-[5/4]"
          >
            <Image
              src="/images/story/scene-desert.jpg"
              alt="BERONEE Permanent Edition Archive"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070707]/85 via-[#070707]/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-center text-white">
              <h2 className="font-editorial text-3xl font-light sm:text-4xl">Permanent Archive</h2>
              <span className="mt-4 inline-block border-b border-white pb-1 text-[10px] uppercase tracking-[0.28em]">
                Discover
              </span>
            </div>
          </Link>
        </section>

        {/* 7. Centered Editorial Quote Section (Dior "World Campaign Quote" rhythm) */}
        <section className="bg-[#F7F3EA] px-6 py-24 text-center text-[#111111] sm:py-32">
          <div className="mx-auto max-w-3xl">
            <p className="text-[10px] uppercase tracking-[0.36em] text-[#88745F]">BERONEE World</p>
            <blockquote className="font-editorial mt-6 text-3xl font-light italic leading-[1.28] sm:text-5xl">
              “Sometimes, a discovery doesn’t begin with an answer. Sometimes, it begins with a question — and two words nobody thought twice about.”
            </blockquote>
            <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-[#88745F]">
              — Episode 01 · The Meaning of Unknown
            </p>
            <Link
              href="/story"
              className="mt-9 inline-block border-b border-[#111111] pb-1 text-[11px] uppercase tracking-[0.28em] text-[#111111] transition-opacity hover:opacity-65"
            >
              Discover
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

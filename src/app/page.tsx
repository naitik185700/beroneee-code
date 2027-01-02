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
  const [heroBlock, collections, products, newArrivals, categories] = await Promise.all([
    prisma.contentBlock.findFirst({ where: { key: 'home.hero', status: 'PUBLISHED' } }).catch(() => null),
    prisma.collection
      .findMany({
        where: { status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
        orderBy: [{ status: 'asc' }, { sortOrder: 'asc' }],
        take: 3,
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
    prisma.product
      .findMany({
        where: { status: 'PUBLISHED', deletedAt: null, isNewArrival: true },
        include: {
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          edition: { select: { editionCode: true, totalQuantity: true, soldQuantity: true, lifecycleStatus: true } },
        },
        take: 4,
      })
      .catch(() => []),
    prisma.category
      .findMany({ where: { isActive: true, deletedAt: null }, orderBy: { sortOrder: 'asc' }, take: 4 })
      .catch(() => []),
  ]);

  const hero = (heroBlock?.data as { heading?: string; description?: string; ctaLabel?: string; ctaHref?: string } | null) ?? {};
  const fallbackImages = ['/textures/adventurer.jpg', '/textures/historian.jpg', '/textures/linen-back.jpg'];

  const heroSlides: HeroSlide[] = [
    {
      id: 'hero-main',
      eyebrow: 'BERONEE · Limited Editions',
      title: hero.heading ?? 'Refined Essentials, Made Once.',
      subtitle:
        hero.description ??
        'Handcrafted silhouettes produced in finite runs. Clean proportion, natural fabrics, and permanent archival identity.',
      ctaLabel: 'Shop All Pieces',
      ctaHref: '/collections/all',
      secondaryLabel: 'New Arrivals',
      secondaryHref: '/collections/new-arrivals',
      imageUrl: '/textures/adventurer.jpg',
    },
    ...collections.slice(0, 2).map((c, idx) => ({
      id: `col-${c.id}`,
      eyebrow: c.status === 'ARCHIVED' ? 'Archived Edition' : `Collection 0${idx + 1}`,
      title: c.name,
      subtitle: c.description ?? 'Explore handcrafted pieces crafted in limited quantities.',
      ctaLabel: 'Shop Collection',
      ctaHref: `/collections/${c.slug}`,
      secondaryLabel: 'View Archive',
      secondaryHref: '/collections/archive',
      imageUrl: c.bannerUrl ?? fallbackImages[(idx + 1) % fallbackImages.length]!,
    })),
  ];

  const featuredProducts = newArrivals.length >= 4 ? newArrivals : products.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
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

      <SiteHeader />

      <main>
        {/* 1. Clean Full-Width Campaign Hero (no 3D roll) */}
        <HomeHeroCarousel slides={heroSlides} />

        {/* 2. Quick Category Navigation Strip */}
        <section className="border-b border-[#88745F]/20 bg-[#FAF7F0]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-4 text-[10px] uppercase tracking-[0.26em] sm:px-8">
            <Link href="/collections/all" className="font-medium text-[#171717] transition-colors hover:text-[#88745F]">
              Shop All
            </Link>
            <Link href="/collections/new-arrivals" className="text-[#524A42] transition-colors hover:text-[#171717]">
              New Arrivals
            </Link>
            <Link href="/collections/best-sellers" className="text-[#524A42] transition-colors hover:text-[#171717]">
              Best Sellers
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/collections/all?category=${encodeURIComponent(cat.slug)}`}
                className="text-[#524A42] transition-colors hover:text-[#171717]"
              >
                {cat.name}
              </Link>
            ))}
            <Link href="/collections/limited-edition" className="text-[#88745F] transition-colors hover:text-[#171717]">
              Limited Edition
            </Link>
          </div>
        </section>

        {/* 3. Featured Products Grid */}
        <section className="bg-[#F1EBDD] px-4 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-10 flex items-end justify-between border-b border-[#88745F]/25 pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-[#88745F]">Featured</p>
                <h2 className="font-editorial mt-1.5 text-3xl font-light sm:text-4xl">
                  Current Editions
                </h2>
              </div>
              <Link
                href="/collections/all"
                className="editorial-link text-[10px] uppercase tracking-[0.26em] text-[#171717] hover:text-[#88745F]"
              >
                View All →
              </Link>
            </div>

            {featuredProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-7">
                {featuredProducts.map((p) => (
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
            ) : (
              <div className="border border-[#88745F]/25 bg-[#FAF7F0] p-12 text-center text-xs text-[#88745F]">
                No products published yet.
              </div>
            )}
          </div>
        </section>

        {/* 4. Clean Collection Cards */}
        <section className="bg-[#FAF7F0] px-4 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-10 flex items-end justify-between border-b border-[#88745F]/25 pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-[#88745F]">Collections</p>
                <h2 className="font-editorial mt-1.5 text-3xl font-light sm:text-4xl">
                  Shop by Edition
                </h2>
              </div>
              <Link
                href="/collections"
                className="editorial-link text-[10px] uppercase tracking-[0.26em] text-[#171717] hover:text-[#88745F]"
              >
                All Collections →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {collections.map((c, idx) => (
                <Link key={c.id} href={`/collections/${c.slug}`} className="group block">
                  <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#88745F]/25 bg-[#E6DDD0]">
                    <Image
                      src={c.bannerUrl ?? fallbackImages[idx % fallbackImages.length]!}
                      alt={c.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <h3 className="font-editorial text-2xl font-light text-[#171717] group-hover:text-[#88745F]">
                      {c.name}
                    </h3>
                    <span className="text-[10px] uppercase tracking-[0.24em] text-[#88745F]">
                      Shop →
                    </span>
                  </div>
                  {c.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-[#524A42]">{c.description}</p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Full Catalogue Preview (if more than 4 products exist) */}
        {products.length > 4 && (
          <section className="bg-[#F1EBDD] px-4 py-20 sm:px-8 sm:py-24">
            <div className="mx-auto max-w-[1440px]">
              <div className="mb-10 flex items-end justify-between border-b border-[#88745F]/25 pb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.3em] text-[#88745F]">Catalogue</p>
                  <h2 className="font-editorial mt-1.5 text-3xl font-light sm:text-4xl">
                    More Pieces
                  </h2>
                </div>
                <Link
                  href="/collections/all"
                  className="editorial-link text-[10px] uppercase tracking-[0.26em] text-[#171717] hover:text-[#88745F]"
                >
                  Shop All →
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-7">
                {products.slice(4, 8).map((p) => (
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
            </div>
          </section>
        )}

        {/* 6. Clean Service & Promise Strip */}
        <section className="border-y border-[#88745F]/20 bg-[#171717] px-4 py-14 text-[#F1EBDD] sm:px-8">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-8 text-center lg:grid-cols-4">
            {[
              ['Express Shipping', 'Complimentary above ₹5,000'],
              ['Limited Editions', 'Fixed quantity · Never restocked'],
              ['Secure Checkout', 'COD & verified payment flow'],
              ['Easy Returns', '7-day return window on unworn items'],
            ].map(([title, sub]) => (
              <div key={title}>
                <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#B6A58B]">
                  {title}
                </p>
                <p className="mt-2 text-xs text-[#F1EBDD]/80">{sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Minimal Brand Note */}
        <section className="bg-[#F1EBDD] px-4 py-20 text-center sm:px-8 sm:py-24">
          <div className="mx-auto max-w-2xl">
            <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">BERONEE</p>
            <h2 className="font-editorial mt-3 text-3xl font-light sm:text-5xl">
              Made Once. Remembered Forever.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#524A42]">
              Every BERONEE garment is released in a finite run. Once an edition sells out, it is archived permanently without automatic restocking.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
              <Link
                href="/collections/all"
                className="bg-[#171717] px-8 py-3.5 text-[10px] uppercase tracking-[0.28em] text-[#F1EBDD] transition-colors hover:bg-[#262421]"
              >
                Shop Collection
              </Link>
              <Link
                href="/archive"
                className="editorial-link text-[10px] uppercase tracking-[0.28em] text-[#171717] hover:text-[#88745F]"
              >
                Permanent Archive →
              </Link>
              <Link
                href="/journal"
                className="editorial-link text-[10px] uppercase tracking-[0.28em] text-[#88745F] hover:text-[#171717]"
              >
                The Journal →
              </Link>
              <Link
                href="/story"
                className="editorial-link text-[10px] uppercase tracking-[0.28em] text-[#171717] hover:text-[#88745F]"
              >
                Read Our Story →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

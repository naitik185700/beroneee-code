import type { Metadata } from 'next';
import Link from 'next/link';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { ProductCard } from '@/components/storefront/ProductCard';
import { CollectionHero } from '@/components/storytelling/CollectionHero';
import { CollectionTimeline } from '@/components/storytelling/CollectionTimeline';
import { JsonLd } from '@/components/seo/JsonLd';
import { CinematicEntrance } from '@/components/storefront/CinematicEntrance';

export const dynamic = 'force-dynamic';

const SPECIAL_TITLES: Record<string, { title: string; subtitle: string; description: string }> = {
  all: {
    title: 'All Editions',
    subtitle: 'The complete BERONEE catalogue.',
    description: 'Browse handcrafted, limited-edition silhouettes across active and archived worlds.',
  },
  'new-arrivals': {
    title: 'New Arrivals',
    subtitle: 'Latest releases from the house.',
    description: 'Recently unveiled limited editions.',
  },
  'best-sellers': {
    title: 'Archive Icons',
    subtitle: 'Signature silhouettes across chapters.',
    description: 'Most sought-after editions from the house.',
  },
  featured: {
    title: 'Featured',
    subtitle: 'Curated editorial highlights.',
    description: 'Selected pieces presented by the creative director.',
  },
  'limited-edition': {
    title: 'Limited Edition',
    subtitle: 'Made once. Remembered forever.',
    description: 'Fixed-quantity releases that are permanently archived once sold out.',
  },
  archive: {
    title: 'Permanent Archive',
    subtitle: 'Editions that will never return.',
    description: 'Historical collections and sold-out pieces preserved for their stories and craft.',
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (SPECIAL_TITLES[slug]) {
    return {
      title: SPECIAL_TITLES[slug]!.title,
      description: SPECIAL_TITLES[slug]!.description,
      alternates: { canonical: `/collections/${slug}` },
    };
  }
  const col = await prisma.collection
    .findFirst({
      where: { slug, status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
      select: { name: true, description: true, seoTitle: true, seoDescription: true },
    })
    .catch(() => null);

  return {
    title: col?.seoTitle ?? col?.name ?? 'Collection',
    description: col?.seoDescription ?? col?.description ?? 'Explore this BERONEE collection world.',
    alternates: { canonical: `/collections/${slug}` },
  };
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; size?: string; category?: string; sort?: string; page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const pageSize = 12;

  const isSpecial = Boolean(SPECIAL_TITLES[slug]);
  const dbCollection = isSpecial
    ? null
    : await prisma.collection
        .findFirst({
          where: { slug, status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
          include: {
            chapters: {
              where: { status: 'PUBLISHED' },
              orderBy: { sortOrder: 'asc' },
              include: {
                panels: { orderBy: { sortOrder: 'asc' } },
                characters: { orderBy: { sortOrder: 'asc' } },
                products: {
                  orderBy: { sortOrder: 'asc' },
                  include: {
                    product: {
                      include: {
                        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
                        edition: { select: { editionCode: true, totalQuantity: true, lifecycleStatus: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        })
        .catch(() => null);

  const meta = SPECIAL_TITLES[slug] ?? {
    title: dbCollection?.name ?? 'Collection',
    subtitle: dbCollection?.description ?? 'An independent narrative edition from BERONEE.',
    description: dbCollection?.description ?? '',
  };

  const where: Prisma.ProductWhereInput = {
    status: slug === 'archive' ? 'ARCHIVED' : { in: ['PUBLISHED', 'ARCHIVED'] },
    deletedAt: null,
    ...(slug === 'new-arrivals' ? { isNewArrival: true } : {}),
    ...(slug === 'best-sellers' ? { isBestSeller: true } : {}),
    ...(slug === 'featured' ? { isFeatured: true } : {}),
    ...(slug === 'limited-edition' ? { isLimited: true } : {}),
    ...(dbCollection ? { collections: { some: { collectionId: dbCollection.id } } } : {}),
    ...(sp.q
      ? {
          OR: [
            { name: { contains: sp.q, mode: 'insensitive' } },
            { sku: { contains: sp.q, mode: 'insensitive' } },
            { description: { contains: sp.q, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(sp.category ? { categories: { some: { category: { slug: sp.category } } } } : {}),
    ...(sp.size ? { variants: { some: { size: sp.size, isAvailable: true, deletedAt: null } } } : {}),
  };

  let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
  if (sp.sort === 'price_asc') orderBy = { basePrice: 'asc' };
  else if (sp.sort === 'price_desc') orderBy = { basePrice: 'desc' };
  else if (sp.sort === 'name_asc') orderBy = { name: 'asc' };

  const [products, total, categories] = await Promise.all([
    prisma.product.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy,
      include: {
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        edition: { select: { editionCode: true, totalQuantity: true, soldQuantity: true, lifecycleStatus: true } },
      },
    }),
    prisma.product.count({ where }),
    prisma.category.findMany({ where: { isActive: true, deletedAt: null }, orderBy: { sortOrder: 'asc' } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const buildHref = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const merged = { ...sp, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, v);
    const qs = u.toString();
    return `/collections/${slug}${qs ? `?${qs}` : ''}`;
  };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
            { '@type': 'ListItem', position: 2, name: 'Collections', item: `${siteUrl}/collections` },
            { '@type': 'ListItem', position: 3, name: meta.title, item: `${siteUrl}/collections/${slug}` },
          ],
        }}
      />
      {slug === 'all' && (
        <CinematicEntrance
          storageKey="beronee_universe_collections_v1"
          eyebrow="The Collection Universe"
          title="Every Discovery Begins with the Unknown."
          ctaLabel="Enter the Universe"
        />
      )}
      <SiteHeader overlayHero={Boolean(dbCollection)} />

      {/* Editorial Story Hero for named DB collections */}
      {dbCollection ? (
        <>
          <CollectionHero
            name={dbCollection.name}
            subtitle={dbCollection.subtitle}
            storyIntro={dbCollection.storyIntro ?? dbCollection.description}
            inspiration={dbCollection.inspiration}
            environment={dbCollection.environment}
            editionLabel={dbCollection.editionLabel ?? (dbCollection.status === 'ARCHIVED' ? 'Archived World' : 'BERONEE Edition')}
            bannerUrl={dbCollection.bannerUrl ?? '/images/collections/signature-hero.jpg'}
            isArchived={dbCollection.status === 'ARCHIVED'}
            isFictionalNote={dbCollection.isFictionalNote}
          />
          {dbCollection.chapters.length > 0 && (
            <CollectionTimeline
              chapters={dbCollection.chapters.map((ch) => ({
                id: ch.id,
                chapterNumber: ch.chapterNumber,
                title: ch.title,
                slug: ch.slug,
                subtitle: ch.subtitle,
                narrative: ch.narrative,
                environmentUrl: ch.environmentUrl,
                layoutVariant: ch.layoutVariant,
                isFictional: ch.isFictional,
                panels: ch.panels.map((p) => ({
                  id: p.id,
                  title: p.title,
                  caption: p.caption,
                  dialogue: p.dialogue,
                  imageUrl: p.imageUrl,
                  alt: p.alt,
                  panelSize: p.panelSize,
                })),
                characters: ch.characters.map((c) => ({
                  id: c.id,
                  name: c.name,
                  role: c.role,
                  bio: c.bio,
                  imageUrl: c.imageUrl,
                  alt: c.alt,
                })),
                products: ch.products.map((cp) => ({
                  id: cp.product.id,
                  name: cp.product.name,
                  slug: cp.product.slug,
                  basePrice: cp.product.basePrice.toString(),
                  salePrice: cp.product.salePrice?.toString() ?? null,
                  image: cp.product.images[0]?.url ?? null,
                  isLimited: Boolean(cp.product.isLimited || cp.product.edition),
                  isSoldOut: Boolean(
                    cp.product.status === 'ARCHIVED' ||
                      cp.product.isSoldOut ||
                      (cp.product.edition && cp.product.edition.lifecycleStatus !== 'PUBLISHED'),
                  ),
                  editionIdentifier: cp.product.edition?.editionCode ?? cp.product.editionIdentifier,
                  originalEditionQuantity: cp.product.edition?.totalQuantity ?? cp.product.originalEditionQuantity,
                })),
              }))}
            />
          )}
        </>
      ) : (
        <div className="mx-auto max-w-[1440px] px-4 pt-16 sm:px-8 sm:pt-20">
          <div className="border-b border-[#88745F]/25 pb-10">
            <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">BERONEE Collection</p>
            <h1 className="font-editorial mt-3 text-5xl font-light sm:text-7xl">{meta.title}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#524A42]">{meta.subtitle}</p>
            {sp.q && <p className="mt-3 text-xs text-[#88745F]">Showing results for “{sp.q}”</p>}
          </div>
        </div>
      )}

      <main id="collection-editions" className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 sm:py-20">
        {/* Minimal filter bar */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#88745F]/25 pb-5 text-[10px] uppercase tracking-[0.22em]">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={buildHref({ category: undefined, page: '1' })}
              className={!sp.category ? 'font-medium text-[#171717] underline underline-offset-4' : 'text-[#88745F] hover:text-[#171717]'}
            >
              All
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                href={buildHref({ category: c.slug, page: '1' })}
                className={sp.category === c.slug ? 'font-medium text-[#171717] underline underline-offset-4' : 'text-[#88745F] hover:text-[#171717]'}
              >
                {c.name}
              </Link>
            ))}
            <span className="text-[#B6A58B]">|</span>
            {['S', 'M', 'L', 'XL'].map((s) => (
              <Link
                key={s}
                href={buildHref({ size: sp.size === s ? undefined : s, page: '1' })}
                className={
                  sp.size === s
                    ? 'border border-[#171717] bg-[#171717] px-2.5 py-0.5 text-[#F1EBDD]'
                    : 'border border-[#88745F]/35 px-2.5 py-0.5 text-[#524A42] hover:border-[#171717]'
                }
              >
                {s}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-4 text-[#88745F]">
            <span>{total} {total === 1 ? 'piece' : 'pieces'}</span>
            <Link href={buildHref({ sort: 'price_asc' })} className={sp.sort === 'price_asc' ? 'text-[#171717]' : 'hover:text-[#171717]'}>
              Price ↑
            </Link>
            <Link href={buildHref({ sort: 'price_desc' })} className={sp.sort === 'price_desc' ? 'text-[#171717]' : 'hover:text-[#171717]'}>
              Price ↓
            </Link>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="border border-[#88745F]/25 bg-[#FAF7F0] px-6 py-20 text-center">
            <p className="font-editorial text-2xl font-light text-[#171717]">No pieces found in this view.</p>
            <p className="mt-2 text-xs text-[#88745F]">Try clearing your filters or exploring all active editions.</p>
            <Link href="/collections/all" className="editorial-link mt-6 text-[10px] uppercase tracking-[0.26em] text-[#171717]">
              View All Editions →
            </Link>
          </div>
        ) : (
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
                  isNewArrival: p.isNewArrival,
                  isBestSeller: p.isBestSeller,
                  isLimited: Boolean(p.isLimited || p.edition),
                  isSoldOut: Boolean(
                    p.status === 'ARCHIVED' ||
                      p.isSoldOut ||
                      (p.edition && p.edition.lifecycleStatus !== 'PUBLISHED'),
                  ),
                  editionIdentifier: p.edition?.editionCode ?? p.editionIdentifier,
                  originalEditionQuantity: p.edition?.totalQuantity ?? p.originalEditionQuantity,
                }}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-14 flex items-center justify-center gap-6 text-[10px] uppercase tracking-[0.26em]">
            {page > 1 && (
              <Link href={buildHref({ page: String(page - 1) })} className="editorial-link text-[#171717]">
                ← Previous
              </Link>
            )}
            <span className="text-[#88745F]">
              Page {page} of {totalPages}
            </span>
            {page < totalPages && (
              <Link href={buildHref({ page: String(page + 1) })} className="editorial-link text-[#171717]">
                Next →
              </Link>
            )}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

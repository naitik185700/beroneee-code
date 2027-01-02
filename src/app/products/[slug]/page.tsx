import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';
import { JsonLd } from '@/components/seo/JsonLd';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product
    .findFirst({
      where: { slug, status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
      select: {
        name: true,
        seoTitle: true,
        seoDescription: true,
        shortDescription: true,
        images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true, alt: true } },
        edition: { select: { editionCode: true, totalQuantity: true } },
      },
    })
    .catch(() => null);

  if (!product) return { title: 'Piece Not Found' };
  const editionSuffix = product.edition ? ` (${product.edition.editionCode} · Limited to ${product.edition.totalQuantity})` : '';
  const description =
    product.seoDescription ??
    product.shortDescription ??
    `${product.name}${editionSuffix} — Handcrafted limited-edition garment by BERONEE.`;

  return {
    title: product.seoTitle ?? product.name,
    description,
    alternates: { canonical: `/products/${slug}` },
    openGraph: {
      title: `${product.name}${editionSuffix} | BERONEE`,
      description,
      type: 'website',
      ...(product.images[0]?.url ? { images: [{ url: product.images[0].url, alt: product.images[0].alt ?? product.name }] } : {}),
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      categories: true,
      collections: { include: { collection: { select: { name: true, slug: true } } }, take: 1 },
      edition: { include: { allocations: true } },
      variants: { where: { deletedAt: null }, include: { inventory: true }, orderBy: { createdAt: 'asc' } },
      reviews: {
        where: { status: 'APPROVED' },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 12,
      },
    },
  });

  if (!product) notFound();

  const catIds = product.categories.map((c) => c.categoryId);
  const related = await prisma.product.findMany({
    where: {
      id: { not: product.id },
      status: { in: ['PUBLISHED', 'ARCHIVED'] },
      deletedAt: null,
      ...(catIds.length > 0 ? { categories: { some: { categoryId: { in: catIds } } } } : {}),
    },
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      edition: { select: { editionCode: true, totalQuantity: true, soldQuantity: true, lifecycleStatus: true } },
    },
    take: 4,
  });

  const parentCollection = product.collections[0]?.collection ?? null;
  const edition = product.edition;
  const allocByVariant = new Map(
    (edition?.allocations ?? []).map((a) => [a.productVariantId, Math.max(0, a.allocatedQuantity - a.soldQuantity)]),
  );

  // Server-side availability: single source of truth from Inventory + formal Edition ceiling
  const variants = product.variants.map((v) => {
    const invAvail = Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0));
    const editionAvail = edition
      ? edition.lifecycleStatus === 'PUBLISHED'
        ? Math.min(invAvail, allocByVariant.get(v.id) ?? 0)
        : 0
      : invAvail;

    return {
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceOverride: v.priceOverride?.toString() ?? null,
      available: editionAvail,
    };
  });

  const totalAvailable = variants.reduce((sum, v) => sum + v.available, 0);
  const isArchivedOrClosed = Boolean(
    product.status === 'ARCHIVED' ||
      product.isSoldOut ||
      (edition && edition.lifecycleStatus !== 'PUBLISHED') ||
      totalAvailable <= 0,
  );

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
    { '@type': 'ListItem', position: 2, name: 'Collections', item: `${siteUrl}/collections` },
    ...(parentCollection
      ? [{ '@type': 'ListItem', position: 3, name: parentCollection.name, item: `${siteUrl}/collections/${parentCollection.slug}` }]
      : []),
    {
      '@type': 'ListItem',
      position: parentCollection ? 4 : 3,
      name: product.name,
      item: `${siteUrl}/products/${product.slug}`,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          sku: product.sku,
          description: product.description,
          image: product.images.map((i) => `${siteUrl}${i.url}`),
          brand: { '@type': 'Brand', name: 'BERONEE' },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: (product.salePrice ?? product.basePrice).toString(),
            availability: isArchivedOrClosed ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
            url: `${siteUrl}/products/${product.slug}`,
          },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        }}
      />
      <SiteHeader />
      <ProductDetailClient
        product={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          description: product.description,
          shortDescription: product.shortDescription,
          basePrice: product.basePrice.toString(),
          salePrice: product.salePrice?.toString() ?? null,
          fabricComposition: product.fabricComposition,
          careInstructions: product.careInstructions,
          sizeGuide: product.sizeGuide,
          craftsmanship: product.craftsmanship,
          isLimited: Boolean(product.isLimited || edition),
          isSoldOut: isArchivedOrClosed,
          status: product.status,
          editionIdentifier: edition?.editionCode ?? product.editionIdentifier,
          originalEditionQuantity: edition?.totalQuantity ?? product.originalEditionQuantity,
          soldQuantity: edition?.soldQuantity ?? product.soldQuantity,
          editionLifecycleStatus: edition?.lifecycleStatus ?? null,
          collectionSlug: parentCollection?.slug ?? null,
          collectionName: parentCollection?.name ?? null,
          images: product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
          variants,
          reviews: product.reviews.map((r) => ({
            id: r.id,
            rating: r.rating,
            title: r.title,
            body: r.body,
            author: r.user.name,
            verifiedPurchase: r.verifiedPurchase,
            createdAt: r.createdAt.toISOString(),
          })),
          related: related.map((p) => ({
            id: p.id,
            name: p.name,
            slug: p.slug,
            basePrice: p.basePrice.toString(),
            salePrice: p.salePrice?.toString() ?? null,
            image: p.images[0]?.url ?? null,
            isLimited: Boolean(p.isLimited || p.edition),
            isSoldOut: Boolean(
              p.status === 'ARCHIVED' || p.isSoldOut || (p.edition && p.edition.lifecycleStatus !== 'PUBLISHED'),
            ),
            editionIdentifier: p.edition?.editionCode ?? null,
            originalEditionQuantity: p.edition?.totalQuantity ?? null,
          })),
        }}
      />
      <SiteFooter />
    </div>
  );
}

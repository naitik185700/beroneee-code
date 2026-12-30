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
      select: { name: true, seoTitle: true, seoDescription: true, shortDescription: true },
    })
    .catch(() => null);

  if (!product) return { title: 'Piece Not Found' };
  return {
    title: product.seoTitle ?? product.name,
    description:
      product.seoDescription ??
      product.shortDescription ??
      `${product.name} — Limited-edition handcrafted garment by BERONEE.`,
    alternates: { canonical: `/products/${slug}` },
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
    include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
    take: 4,
  });

  const parentCollection = product.collections[0]?.collection ?? null;
  const totalAvailable = product.variants.reduce(
    (sum, v) => sum + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
    0,
  );
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002';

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
            availability:
              product.status === 'ARCHIVED' || totalAvailable <= 0
                ? 'https://schema.org/SoldOut'
                : 'https://schema.org/InStock',
            url: `${siteUrl}/products/${product.slug}`,
          },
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
          isLimited: product.isLimited,
          status: product.status,
          collectionSlug: parentCollection?.slug ?? null,
          collectionName: parentCollection?.name ?? null,
          images: product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
          variants: product.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            size: v.size,
            color: v.color,
            priceOverride: v.priceOverride?.toString() ?? null,
            available: Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
          })),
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
            isLimited: p.isLimited,
          })),
        }}
      />
      <SiteFooter />
    </div>
  );
}

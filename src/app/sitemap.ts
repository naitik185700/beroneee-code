import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002';

  const [collections, products] = await Promise.all([
    prisma.collection
      .findMany({ where: { status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null }, select: { slug: true, updatedAt: true } })
      .catch(() => []),
    prisma.product
      .findMany({ where: { status: { in: ['PUBLISHED', 'ARCHIVED'] }, deletedAt: null }, select: { slug: true, updatedAt: true } })
      .catch(() => []),
  ]);

  const staticRoutes = ['', '/collections', '/collections/all', '/collections/archive', '/story', '/craftsmanship', '/journal', '/fabric-roll-demo', '/contact', '/shipping-and-returns', '/privacy', '/terms'];

  return [
    ...staticRoutes.map((route) => ({ url: `${baseUrl}${route}`, lastModified: new Date() })),
    ...collections.map((c) => ({ url: `${baseUrl}/collections/${c.slug}`, lastModified: c.updatedAt })),
    ...products.map((p) => ({ url: `${baseUrl}/products/${p.slug}`, lastModified: p.updatedAt })),
  ];
}

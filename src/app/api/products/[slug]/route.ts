import { prisma } from '@/lib/prisma';
import { ok, fail, route } from '@/lib/api';

export const GET = route(async (_req: Request, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const product = await prisma.product.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
      collections: { include: { collection: { select: { id: true, name: true, slug: true } } } },
      attributes: true,
      variants: {
        where: { deletedAt: null },
        include: { inventory: { select: { quantity: true, reserved: true, lowStockThreshold: true } } },
        orderBy: { createdAt: 'asc' },
      },
      reviews: {
        where: { status: 'APPROVED' },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
    },
  });

  if (!product) return fail(404, 'Product not found', 'not_found');

  const categoryIds = product.categories.map((c) => c.categoryId);
  const related = await prisma.product.findMany({
    where: {
      id: { not: product.id },
      status: 'PUBLISHED',
      deletedAt: null,
      ...(categoryIds.length > 0 ? { categories: { some: { categoryId: { in: categoryIds } } } } : {}),
    },
    include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
    take: 4,
    orderBy: { isFeatured: 'desc' },
  });

  return ok({
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    description: product.description,
    shortDescription: product.shortDescription,
    brand: product.brand,
    productType: product.productType,
    basePrice: product.basePrice.toString(),
    salePrice: product.salePrice?.toString() ?? null,
    taxRatePercent: product.taxRatePercent.toString(),
    videoUrl: product.videoUrl,
    modelUrl: product.modelUrl,
    fabricComposition: product.fabricComposition,
    careInstructions: product.careInstructions,
    sizeGuide: product.sizeGuide,
    craftsmanship: product.craftsmanship,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    isBestSeller: product.isBestSeller,
    isLimited: product.isLimited,
    images: product.images,
    categories: product.categories.map((c) => c.category),
    collections: product.collections.map((c) => c.collection),
    attributes: product.attributes,
    variants: product.variants.map((v) => {
      const avail = Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0));
      return {
        id: v.id,
        sku: v.sku,
        size: v.size,
        color: v.color,
        priceOverride: v.priceOverride?.toString() ?? null,
        weightGrams: v.weightGrams,
        isAvailable: v.isAvailable,
        available: avail,
        lowStock: avail > 0 && avail <= (v.inventory?.lowStockThreshold ?? 5),
      };
    }),
    reviews: product.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verifiedPurchase: r.verifiedPurchase,
      response: r.response,
      author: r.user.name,
      createdAt: r.createdAt,
    })),
    related: related.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      basePrice: p.basePrice.toString(),
      salePrice: p.salePrice?.toString() ?? null,
      image: p.images[0]?.url ?? null,
    })),
  });
});

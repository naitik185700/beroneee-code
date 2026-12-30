import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ok, route, paging } from '@/lib/api';

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const { page, pageSize, skip, take } = paging(url, 48);
  const q = url.searchParams.get('q')?.trim();
  const category = url.searchParams.get('category')?.trim();
  const collection = url.searchParams.get('collection')?.trim();
  const size = url.searchParams.get('size')?.trim();
  const productType = url.searchParams.get('productType')?.trim();
  const availability = url.searchParams.get('availability')?.trim();
  const featured = url.searchParams.get('featured') === 'true';
  const newArrival = url.searchParams.get('newArrival') === 'true';
  const bestSeller = url.searchParams.get('bestSeller') === 'true';
  const limited = url.searchParams.get('limited') === 'true';
  const minPrice = url.searchParams.get('minPrice');
  const maxPrice = url.searchParams.get('maxPrice');
  const sort = url.searchParams.get('sort') ?? 'newest';

  const where: Prisma.ProductWhereInput = {
    status: 'PUBLISHED',
    deletedAt: null,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { sku: { contains: q, mode: 'insensitive' } },
            { shortDescription: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(category ? { categories: { some: { category: { slug: category, deletedAt: null } } } } : {}),
    ...(collection ? { collections: { some: { collection: { slug: collection, deletedAt: null } } } } : {}),
    ...(productType ? { productType: { equals: productType, mode: 'insensitive' } } : {}),
    ...(featured ? { isFeatured: true } : {}),
    ...(newArrival ? { isNewArrival: true } : {}),
    ...(bestSeller ? { isBestSeller: true } : {}),
    ...(limited ? { isLimited: true } : {}),
    ...(size ? { variants: { some: { size, isAvailable: true, deletedAt: null } } } : {}),
    ...(availability === 'in_stock'
      ? { variants: { some: { isAvailable: true, deletedAt: null, inventory: { quantity: { gt: 0 } } } } }
      : {}),
    ...(minPrice || maxPrice
      ? {
          basePrice: {
            ...(minPrice && !Number.isNaN(Number(minPrice)) ? { gte: Number(minPrice) } : {}),
            ...(maxPrice && !Number.isNaN(Number(maxPrice)) ? { lte: Number(maxPrice) } : {}),
          },
        }
      : {}),
  };

  let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
  if (sort === 'price_asc') orderBy = { basePrice: 'asc' };
  else if (sort === 'price_desc') orderBy = { basePrice: 'desc' };
  else if (sort === 'name_asc') orderBy = { name: 'asc' };
  else if (sort === 'featured') orderBy = { isFeatured: 'desc' };

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take,
      orderBy,
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
        collections: { include: { collection: { select: { id: true, name: true, slug: true } } } },
        variants: {
          where: { deletedAt: null },
          include: { inventory: { select: { quantity: true, reserved: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const data = items.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    shortDescription: p.shortDescription,
    basePrice: p.basePrice.toString(),
    salePrice: p.salePrice?.toString() ?? null,
    isFeatured: p.isFeatured,
    isNewArrival: p.isNewArrival,
    isBestSeller: p.isBestSeller,
    isLimited: p.isLimited,
    productType: p.productType,
    images: p.images,
    categories: p.categories.map((c) => c.category),
    collections: p.collections.map((c) => c.collection),
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceOverride: v.priceOverride?.toString() ?? null,
      isAvailable: v.isAvailable,
      available: Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
    })),
  }));

  return ok(data, { meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
});

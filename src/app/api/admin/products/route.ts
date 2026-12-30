import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, paging, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  await requirePermission('products.read');
  const url = new URL(req.url);
  const { page, pageSize, skip, take } = paging(url, 100);
  const q = url.searchParams.get('q')?.trim();
  const status = url.searchParams.get('status')?.trim();

  const where = {
    deletedAt: null,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' as const } },
            { sku: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
    ...(status && ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(status)
      ? { status: status as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        categories: { include: { category: { select: { id: true, name: true } } } },
        variants: { where: { deletedAt: null }, include: { inventory: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const data = items.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    status: p.status,
    basePrice: p.basePrice.toString(),
    salePrice: p.salePrice?.toString() ?? null,
    isFeatured: p.isFeatured,
    isNewArrival: p.isNewArrival,
    isBestSeller: p.isBestSeller,
    isLimited: p.isLimited,
    image: p.images[0]?.url ?? null,
    categories: p.categories.map((c) => c.category),
    variantCount: p.variants.length,
    totalStock: p.variants.reduce((s, v) => s + (v.inventory?.quantity ?? 0), 0),
    updatedAt: p.updatedAt,
  }));

  return ok(data, { meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
});

const createSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).regex(/^[a-z0-9-]+$/),
  sku: z.string().trim().min(2).max(60),
  description: z.string().max(5000).default(''),
  shortDescription: z.string().max(400).optional(),
  productType: z.string().max(80).optional(),
  basePrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  salePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  costPrice: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  taxRatePercent: z.string().regex(/^\d+(\.\d{1,2})?$/).default('5'),
  fabricComposition: z.string().max(300).optional(),
  careInstructions: z.string().max(500).optional(),
  sizeGuide: z.string().max(500).optional(),
  craftsmanship: z.string().max(500).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isLimited: z.boolean().default(false),
  imageUrl: z.string().max(500).optional(),
  categoryId: z.string().uuid().optional(),
  collectionId: z.string().uuid().optional(),
  sizes: z.array(z.string().trim().min(1).max(16)).min(1).default(['S', 'M', 'L', 'XL']),
  initialStock: z.number().int().min(0).max(10000).default(10),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('products.create');
  assertCsrf(ctx, req);
  const b = await parseBody(req, createSchema);

  const created = await prisma.$transaction(async (tx) => {
    const p = await tx.product.create({
      data: {
        name: b.name,
        slug: b.slug,
        sku: b.sku,
        description: b.description,
        shortDescription: b.shortDescription ?? null,
        productType: b.productType ?? null,
        basePrice: b.basePrice,
        salePrice: b.salePrice ?? null,
        costPrice: b.costPrice ?? null,
        taxRatePercent: b.taxRatePercent,
        fabricComposition: b.fabricComposition ?? null,
        careInstructions: b.careInstructions ?? null,
        sizeGuide: b.sizeGuide ?? null,
        craftsmanship: b.craftsmanship ?? null,
        status: b.status,
        isFeatured: b.isFeatured,
        isNewArrival: b.isNewArrival,
        isBestSeller: b.isBestSeller,
        isLimited: b.isLimited,
        ...(b.imageUrl ? { images: { create: [{ url: b.imageUrl, alt: b.name, sortOrder: 0 }] } } : {}),
        ...(b.categoryId ? { categories: { create: [{ categoryId: b.categoryId }] } } : {}),
        ...(b.collectionId ? { collections: { create: [{ collectionId: b.collectionId }] } } : {}),
      },
    });
    for (const size of b.sizes) {
      const v = await tx.productVariant.create({
        data: { productId: p.id, sku: `${b.sku}-${size}`, size },
      });
      await tx.inventory.create({ data: { variantId: v.id, quantity: b.initialStock } });
    }
    return p;
  });

  await audit(ctx.userId, 'PRODUCT_CREATE', 'Product', created.id, { sku: created.sku }, clientIp(req));
  return ok(created, { status: 201 });
});

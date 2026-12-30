import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requirePermission('products.read');
  const { id } = await ctx.params;
  const p = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      categories: true,
      collections: true,
      variants: { where: { deletedAt: null }, include: { inventory: true } },
    },
  });
  if (!p) return fail(404, 'Product not found', 'not_found');
  return ok({ ...p, basePrice: p.basePrice.toString(), salePrice: p.salePrice?.toString() ?? null });
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: z.string().max(5000).optional(),
  shortDescription: z.string().max(400).nullable().optional(),
  basePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  salePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  isFeatured: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isLimited: z.boolean().optional(),
});

export const PATCH = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requirePermission('products.update');
  assertCsrf(user, req);
  const { id } = await ctx.params;
  const b = await parseBody(req, patchSchema);
  const updated = await prisma.product.update({ where: { id }, data: b });
  await audit(user.userId, 'PRODUCT_UPDATE', 'Product', id, b as never, clientIp(req));
  return ok(updated);
});

export const DELETE = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requirePermission('products.delete');
  assertCsrf(user, req);
  const { id } = await ctx.params;
  await prisma.product.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  await audit(user.userId, 'PRODUCT_ARCHIVE', 'Product', id, undefined, clientIp(req));
  return ok({ archived: true });
});

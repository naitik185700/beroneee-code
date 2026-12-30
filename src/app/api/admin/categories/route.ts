import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('categories.manage');
  return ok(
    await prisma.category.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { parent: { select: { id: true, name: true } }, _count: { select: { products: true } } },
    }),
  );
});

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
  description: z.string().max(1000).optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('categories.manage');
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  const c = await prisma.category.create({ data: b });
  await audit(ctx.userId, 'CATEGORY_CREATE', 'Category', c.id, { name: c.name }, clientIp(req));
  return ok(c, { status: 201 });
});

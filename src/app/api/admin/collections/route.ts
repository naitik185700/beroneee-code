import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('collections.manage');
  return ok(
    await prisma.collection.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { products: true } } },
    }),
  );
});

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  description: z.string().max(1500).optional(),
  isFeatured: z.boolean().default(false),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  sortOrder: z.number().int().default(0),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('collections.manage');
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  const c = await prisma.collection.create({ data: b });
  await audit(ctx.userId, 'COLLECTION_CREATE', 'Collection', c.id, { name: c.name }, clientIp(req));
  return ok(c, { status: 201 });
});

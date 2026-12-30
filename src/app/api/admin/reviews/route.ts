import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('reviews.moderate');
  const reviews = await prisma.productReview.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { name: true, slug: true } },
      user: { select: { name: true, email: true } },
    },
  });
  return ok(reviews);
});

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['APPROVED', 'REJECTED', 'HIDDEN']),
  response: z.string().max(1000).optional(),
});

export const PATCH = route(async (req: Request) => {
  const ctx = await requirePermission('reviews.moderate');
  assertCsrf(ctx, req);
  const b = await parseBody(req, patchSchema);
  const updated = await prisma.productReview.update({
    where: { id: b.id },
    data: { status: b.status, ...(b.response !== undefined ? { response: b.response } : {}) },
  });
  await audit(ctx.userId, 'REVIEW_MODERATE', 'ProductReview', b.id, { status: b.status }, clientIp(req));
  return ok(updated);
});

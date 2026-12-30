import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody } from '@/lib/api';
import { requireCustomer, assertCsrf } from '@/lib/auth';

const schema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().max(1500).optional(),
});

export const POST = route(async (req: Request) => {
  const ctx = await requireCustomer();
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  // Verified purchase flag is ONLY set when a delivered order containing the product exists
  const bought = await prisma.orderItem.findFirst({
    where: { productId: b.productId, order: { userId: ctx.userId, status: { in: ['DELIVERED', 'CONFIRMED', 'SHIPPED'] } } },
  });
  const review = await prisma.productReview.upsert({
    where: { productId_userId: { productId: b.productId, userId: ctx.userId } },
    update: { rating: b.rating, title: b.title ?? null, body: b.body ?? null, status: 'PENDING', verifiedPurchase: Boolean(bought) },
    create: { productId: b.productId, userId: ctx.userId, rating: b.rating, title: b.title ?? null, body: b.body ?? null, status: 'PENDING', verifiedPurchase: Boolean(bought) },
  });
  return ok(review, { status: 201 });
});

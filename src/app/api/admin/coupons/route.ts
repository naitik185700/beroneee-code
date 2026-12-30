import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('coupons.manage');
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  return ok(
    coupons.map((c) => ({
      ...c,
      value: c.value.toString(),
      minSubtotal: c.minSubtotal?.toString() ?? null,
      maxDiscount: c.maxDiscount?.toString() ?? null,
    })),
  );
});

const schema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(40),
  description: z.string().max(300).optional(),
  type: z.enum(['PERCENTAGE', 'FIXED', 'FREE_SHIPPING']),
  value: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  minSubtotal: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  maxDiscount: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  firstOrderOnly: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('coupons.manage');
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  const c = await prisma.coupon.create({ data: b });
  await audit(ctx.userId, 'COUPON_CREATE', 'Coupon', c.id, { code: c.code }, clientIp(req));
  return ok(c, { status: 201 });
});

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody } from '@/lib/api';
import { requireCustomer, assertCsrf } from '@/lib/auth';

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().min(4).max(12),
  country: z.string().trim().min(2).max(80).default('India'),
  isDefault: z.boolean().optional(),
});

export const GET = route(async () => {
  const ctx = await requireCustomer();
  const list = await prisma.address.findMany({
    where: { userId: ctx.userId, deletedAt: null },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return ok(list);
});

export const POST = route(async (req: Request) => {
  const ctx = await requireCustomer();
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  if (b.isDefault) {
    await prisma.address.updateMany({ where: { userId: ctx.userId }, data: { isDefault: false } });
  }
  const addr = await prisma.address.create({ data: { userId: ctx.userId, ...b, line2: b.line2 ?? null } });
  return ok(addr, { status: 201 });
});

export const DELETE = route(async (req: Request) => {
  const ctx = await requireCustomer();
  assertCsrf(ctx, req);
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return fail(400, 'Address id required', 'validation');
  await prisma.address.updateMany({ where: { id, userId: ctx.userId }, data: { deletedAt: new Date() } });
  return ok({ deleted: true });
});

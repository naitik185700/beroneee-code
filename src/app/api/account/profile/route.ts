import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody } from '@/lib/api';
import { requireCustomer, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  const ctx = await requireCustomer();
  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      addresses: { where: { deletedAt: null }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
      wishlist: {
        include: {
          items: {
            include: {
              product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
            },
          },
        },
      },
    },
  });
  if (!user) return fail(404, 'Account not found', 'not_found');
  return ok(user);
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
});

export const PATCH = route(async (req: Request) => {
  const ctx = await requireCustomer();
  assertCsrf(ctx, req);
  const b = await parseBody(req, patchSchema);
  const updated = await prisma.user.update({
    where: { id: ctx.userId },
    data: { ...(b.name ? { name: b.name } : {}), ...(b.phone !== undefined ? { phone: b.phone } : {}) },
    select: { id: true, name: true, email: true, phone: true },
  });
  return ok(updated);
});

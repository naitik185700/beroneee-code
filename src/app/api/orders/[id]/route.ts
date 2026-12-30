import { prisma } from '@/lib/prisma';
import { ok, fail, route } from '@/lib/api';
import { requireCustomer } from '@/lib/auth';

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireCustomer();
  const { id } = await ctx.params;
  const order = await prisma.order.findFirst({
    where: { id, userId: user.userId },
    include: {
      items: true,
      addresses: true,
      history: { orderBy: { createdAt: 'asc' } },
      shipments: { include: { events: { orderBy: { occurredAt: 'desc' } } } },
      payments: { select: { id: true, method: true, status: true, amount: true, currency: true, createdAt: true } },
    },
  });
  if (!order) return fail(404, 'Order not found', 'not_found');
  return ok(order);
});

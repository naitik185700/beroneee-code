import { prisma } from '@/lib/prisma';
import { ok, fail, route } from '@/lib/api';
import { requireCustomer } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const orderNumber = url.searchParams.get('orderNumber')?.trim();
  const email = url.searchParams.get('email')?.trim().toLowerCase();

  // Guest / public order tracking requires BOTH orderNumber and matching email
  if (orderNumber && email) {
    const order = await prisma.order.findFirst({
      where: { orderNumber, email },
      include: {
        items: true,
        addresses: true,
        history: { orderBy: { createdAt: 'asc' } },
        shipments: { include: { events: { orderBy: { occurredAt: 'desc' } } } },
      },
    });
    if (!order) return fail(404, 'Order not found', 'not_found');
    return ok(order);
  }

  const ctx = await requireCustomer();
  const orders = await prisma.order.findMany({
    where: { userId: ctx.userId },
    include: {
      items: true,
      shipments: { include: { events: { orderBy: { occurredAt: 'desc' }, take: 5 } } },
      history: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: { createdAt: 'desc' },
  });
  return ok(orders);
});

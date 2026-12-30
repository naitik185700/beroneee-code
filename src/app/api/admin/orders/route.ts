import { prisma } from '@/lib/prisma';
import { ok, route, paging } from '@/lib/api';
import { requirePermission } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  await requirePermission('orders.read');
  const url = new URL(req.url);
  const { page, pageSize, skip, take } = paging(url, 100);
  const q = url.searchParams.get('q')?.trim();
  const status = url.searchParams.get('status')?.trim();

  const where = {
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: 'insensitive' as const } },
            { email: { contains: q, mode: 'insensitive' as const } },
            { phone: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
    ...(status ? { status: status as never } : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true, email: true } },
        items: { select: { id: true, name: true, size: true, quantity: true } },
        shipments: { select: { provider: true, trackingNumber: true, status: true }, take: 1 },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return ok(
    orders.map((o) => ({
      ...o,
      subtotal: o.subtotal.toString(),
      discountTotal: o.discountTotal.toString(),
      shippingTotal: o.shippingTotal.toString(),
      taxTotal: o.taxTotal.toString(),
      grandTotal: o.grandTotal.toString(),
    })),
    { meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } },
  );
});

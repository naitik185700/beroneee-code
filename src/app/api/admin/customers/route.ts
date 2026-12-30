import { prisma } from '@/lib/prisma';
import { ok, route, paging } from '@/lib/api';
import { requirePermission } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  await requirePermission('customers.read');
  const url = new URL(req.url);
  const { page, pageSize, skip, take } = paging(url, 100);
  const q = url.searchParams.get('q')?.trim();

  const where = {
    type: 'CUSTOMER' as const,
    deletedAt: null,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' as const } },
            { email: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        orders: { select: { grandTotal: true, status: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return ok(
    users.map((u) => {
      const valid = u.orders.filter((o) => o.status !== 'CANCELLED');
      const ltv = valid.reduce((s, o) => s + Number(o.grandTotal), 0);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        status: u.status,
        orderCount: u.orders.length,
        lifetimeSpend: ltv.toFixed(2),
        avgOrderValue: (valid.length > 0 ? ltv / valid.length : 0).toFixed(2),
        createdAt: u.createdAt,
      };
    }),
    { meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } },
  );
});

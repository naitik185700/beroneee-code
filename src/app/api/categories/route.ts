import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/api';

export const GET = route(async () => {
  const categories = await prisma.category.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: true } } },
  });
  return ok(categories);
});

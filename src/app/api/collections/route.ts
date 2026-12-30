import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/api';

export const GET = route(async () => {
  const collections = await prisma.collection.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: true } } },
  });
  return ok(collections);
});

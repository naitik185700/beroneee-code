import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/api';

export const GET = route(async (req: Request) => {
  const key = new URL(req.url).searchParams.get('key');
  if (key) {
    const block = await prisma.contentBlock.findFirst({ where: { key, status: 'PUBLISHED' } });
    return ok(block?.data ?? null);
  }
  const [blocks, faqs, nav] = await Promise.all([
    prisma.contentBlock.findMany({ where: { status: 'PUBLISHED' } }),
    prisma.fAQ.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.navigationItem.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
  ]);
  return ok({
    blocks: Object.fromEntries(blocks.map((b) => [b.key, b.data])),
    faqs,
    navigation: nav,
  });
});

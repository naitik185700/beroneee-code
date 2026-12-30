import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('cms.read');
  const [blocks, pages, faqs] = await Promise.all([
    prisma.contentBlock.findMany({ orderBy: { key: 'asc' } }),
    prisma.page.findMany({ orderBy: { slug: 'asc' } }),
    prisma.fAQ.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);
  return ok({ blocks, pages, faqs });
});

const schema = z.object({
  key: z.string().trim().min(2).max(80),
  data: z.record(z.string(), z.unknown()),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('cms.update');
  if (req.headers.get('x-publish') === 'true') await requirePermission('cms.publish');
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  const block = await prisma.contentBlock.upsert({
    where: { key: b.key },
    update: { data: b.data as never, status: b.status },
    create: { key: b.key, data: b.data as never, status: b.status },
  });
  await audit(ctx.userId, 'CMS_UPDATE', 'ContentBlock', block.id, { key: b.key, status: b.status }, clientIp(req));
  return ok(block);
});

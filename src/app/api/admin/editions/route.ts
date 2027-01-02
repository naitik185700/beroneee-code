import { z } from 'zod';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { createEdition, listEditions } from '@/server/services/editions';

export const GET = route(async () => {
  await requirePermission('editions.read');
  return ok(await listEditions());
});

const createSchema = z.object({
  productId: z.string().uuid(),
  editionCode: z.string().trim().min(2).max(60).regex(/^[A-Za-z0-9-_]+$/),
  editionName: z.string().trim().min(2).max(160),
  totalQuantity: z.number().int().positive().max(100000),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('editions.create');
  assertCsrf(ctx, req);
  const b = await parseBody(req, createSchema);
  const edition = await createEdition(b, ctx.userId);
  await audit(ctx.userId, 'EDITION_CREATE', 'Edition', edition.id, { editionCode: edition.editionCode, totalQuantity: edition.totalQuantity }, clientIp(req));
  return ok(edition, { status: 201 });
});

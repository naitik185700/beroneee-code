import { z } from 'zod';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { getEditionById, updateDraftEdition } from '@/server/services/editions';

export const GET = route(async (_req: Request, context: { params: Promise<{ id: string }> }) => {
  await requirePermission('editions.read');
  const { id } = await context.params;
  return ok(await getEditionById(id));
});

const patchSchema = z.object({
  editionName: z.string().trim().min(2).max(160).optional(),
  totalQuantity: z.number().int().positive().max(100000).optional(),
});

export const PATCH = route(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const ctx = await requirePermission('editions.update');
  assertCsrf(ctx, req);
  const { id } = await context.params;
  const b = await parseBody(req, patchSchema);
  const updated = await updateDraftEdition(id, b, ctx.userId);
  await audit(ctx.userId, 'EDITION_UPDATE', 'Edition', id, b, clientIp(req));
  return ok(updated);
});

import { z } from 'zod';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { setVariantAllocations } from '@/server/services/editions';

const schema = z.object({
  allocations: z
    .array(
      z.object({
        productVariantId: z.string().uuid(),
        allocatedQuantity: z.number().int().min(0).max(100000),
      }),
    )
    .min(1),
});

export const POST = route(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const ctx = await requirePermission('editions.update');
  assertCsrf(ctx, req);
  const { id } = await context.params;
  const b = await parseBody(req, schema);
  const updated = await setVariantAllocations(id, b.allocations, ctx.userId);
  await audit(ctx.userId, 'EDITION_ALLOCATIONS_SET', 'Edition', id, { count: b.allocations.length }, clientIp(req));
  return ok(updated);
});

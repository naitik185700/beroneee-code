import { z } from 'zod';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { transitionEdition } from '@/server/services/editions';

const schema = z.object({
  toStatus: z.enum(['PUBLISHED', 'SOLD_OUT', 'CLOSED', 'ARCHIVED']),
  note: z.string().max(500).optional(),
});

export const POST = route(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const { id } = await context.params;
  const b = await parseBody(req, schema);
  const perm =
    b.toStatus === 'PUBLISHED'
      ? 'editions.publish'
      : b.toStatus === 'ARCHIVED'
        ? 'editions.archive'
        : 'editions.close';
  const ctx = await requirePermission(perm);
  assertCsrf(ctx, req);
  const updated = await transitionEdition(id, b.toStatus, ctx.userId, b.note);
  await audit(ctx.userId, `EDITION_${b.toStatus}`, 'Edition', id, { toStatus: b.toStatus, note: b.note }, clientIp(req));
  return ok(updated);
});

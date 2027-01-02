import { ok, route } from '@/lib/api';
import { requirePermission } from '@/lib/auth';
import { getEditionLedger } from '@/server/services/editions';

export const GET = route(async (_req: Request, context: { params: Promise<{ id: string }> }) => {
  await requirePermission('editions.ledger.read');
  const { id } = await context.params;
  return ok(await getEditionLedger(id));
});

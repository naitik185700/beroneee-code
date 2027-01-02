import { ok, route } from '@/lib/api';
import { requirePermission } from '@/lib/auth';
import { listOwnershipRecords } from '@/server/services/editions';

export const GET = route(async (req: Request) => {
  await requirePermission('editions.ownership.read');
  const url = new URL(req.url);
  const editionId = url.searchParams.get('editionId') ?? undefined;
  return ok(await listOwnershipRecords(editionId));
});

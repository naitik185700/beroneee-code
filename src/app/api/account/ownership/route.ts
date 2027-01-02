import { ok, route } from '@/lib/api';
import { requireCustomer } from '@/lib/auth';
import { getCustomerOwnershipRecords } from '@/server/services/editions';

export const GET = route(async () => {
  const ctx = await requireCustomer();
  return ok(await getCustomerOwnershipRecords(ctx.userId));
});

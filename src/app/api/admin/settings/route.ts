import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { razorpayConfigured } from '@/lib/payments';

export const GET = route(async () => {
  await requirePermission('settings.manage');
  const rows = await prisma.storeSetting.findMany({ orderBy: { key: 'asc' } });
  return ok({
    settings: Object.fromEntries(rows.map((r) => [r.key, r.value])),
    integrations: {
      razorpay: razorpayConfigured(),
      objectStorage: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID),
      emailProvider: Boolean(process.env.EMAIL_PROVIDER_API_KEY),
    },
  });
});

const schema = z.object({ key: z.string().min(2).max(80), value: z.unknown() });

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('settings.manage');
  assertCsrf(ctx, req);
  const b = await parseBody(req, schema);
  const row = await prisma.storeSetting.upsert({
    where: { key: b.key },
    update: { value: b.value as never },
    create: { key: b.key, value: b.value as never },
  });
  await audit(ctx.userId, 'SETTING_UPDATE', 'StoreSetting', b.key, undefined, clientIp(req));
  return ok(row);
});

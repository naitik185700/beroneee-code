import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, clientIp, fail } from '@/lib/api';
import { rateLimit } from '@/lib/rateLimit';

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(200) });

export const POST = route(async (req: Request) => {
  if (!rateLimit(`nl:${clientIp(req) ?? 'x'}`, 10, 60 * 60 * 1000)) return fail(429, 'Too many requests', 'rate_limited');
  const { email } = await parseBody(req, schema);
  await prisma.newsletterSubscriber.upsert({
    where: { email },
    update: { unsubscribedAt: null },
    create: { email },
  });
  return ok({ subscribed: true }, { status: 201 });
});

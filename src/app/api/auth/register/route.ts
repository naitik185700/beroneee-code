import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody, clientIp } from '@/lib/api';
import { createSession, hashPassword } from '@/lib/auth';
import { rateLimit } from '@/lib/rateLimit';

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(10).max(200),
  phone: z.string().trim().max(20).optional(),
});

export const POST = route(async (req: Request) => {
  if (!rateLimit(`register:${clientIp(req) ?? 'x'}`, 10, 60 * 60 * 1000)) return fail(429, 'Too many attempts', 'rate_limited');
  const b = await parseBody(req, schema);
  if (await prisma.user.findUnique({ where: { email: b.email } })) return fail(409, 'Email already registered', 'conflict');
  const user = await prisma.user.create({
    data: { email: b.email, name: b.name, phone: b.phone, passwordHash: await hashPassword(b.password), profile: { create: {} }, wishlist: { create: {} } },
  });
  const s = await createSession(user.id, 'storefront', { ip: clientIp(req), userAgent: req.headers.get('user-agent') });
  return ok({ id: user.id, name: user.name, email: user.email, csrfToken: s.csrfToken }, { status: 201 });
});

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody, clientIp, audit } from '@/lib/api';
import { createSession, verifyPassword, hashPassword } from '@/lib/auth';
import { rateLimit, recordFailedLogin, resetFailedLogins } from '@/lib/rateLimit';

const schema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200), scope: z.enum(['storefront', 'admin']).default('storefront') });
// Used to equalise timing when the account does not exist
const DUMMY = hashPassword('dummy-password-for-timing');

export const POST = route(async (req: Request) => {
  const ip = clientIp(req);
  if (!rateLimit(`login:${ip ?? 'x'}`, 20, 15 * 60 * 1000)) return fail(429, 'Too many attempts', 'rate_limited');
  const b = await parseBody(req, schema);
  const user = await prisma.user.findUnique({ where: { email: b.email } });
  const generic = () => fail(401, 'Invalid email or password', 'invalid_credentials');
  if (!user || user.deletedAt) { await verifyPassword(await DUMMY, b.password); return generic(); }
  if (user.lockedUntil && user.lockedUntil > new Date()) return fail(423, 'Account temporarily locked. Try again later.', 'locked');
  if (user.status !== 'ACTIVE') return fail(403, 'Account suspended', 'suspended');
  if (!(await verifyPassword(user.passwordHash, b.password))) {
    await recordFailedLogin(user.id);
    if (user.type === 'STAFF') await audit(user.id, 'LOGIN_FAILED', 'User', user.id, undefined, ip);
    return generic();
  }
  // Admin scope requires a staff account; customers can never obtain an admin session.
  if (b.scope === 'admin' && user.type !== 'STAFF') return generic();
  await resetFailedLogins(user.id);
  const s = await createSession(user.id, b.scope, { ip, userAgent: req.headers.get('user-agent') });
  if (user.type === 'STAFF') await audit(user.id, 'LOGIN', 'User', user.id, undefined, ip);
  return ok({ id: user.id, name: user.name, csrfToken: s.csrfToken });
});

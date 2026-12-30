import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, fail, clientIp } from '@/lib/api';
import { hashPassword, revokeAllSessions } from '@/lib/auth';
import { rateLimit } from '@/lib/rateLimit';
import { sendEmail } from '@/lib/email';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export const POST = route(async (req: Request) => {
  const url = new URL(req.url);
  const step = url.searchParams.get('step') ?? 'request';
  if (!rateLimit(`pwreset:${clientIp(req) ?? 'x'}`, 10, 60 * 60 * 1000)) return fail(429, 'Too many attempts', 'rate_limited');

  if (step === 'request') {
    const { email } = await parseBody(req, z.object({ email: z.string().trim().toLowerCase().email() }));
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.status === 'ACTIVE') {
      const token = randomBytes(32).toString('hex');
      await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha(token), expiresAt: new Date(Date.now() + 30 * 60_000) } });
      await sendEmail(email, 'Reset your BERONEE password', `Reset link: ${process.env.APP_URL ?? ''}/account/reset?token=${token}\nExpires in 30 minutes.`);
    }
    return ok({ sent: true }); // same response either way: no account enumeration
  }

  const b = await parseBody(req, z.object({ token: z.string().min(20), password: z.string().min(10).max(200) }));
  const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha(b.token) } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) return fail(400, 'Invalid or expired token', 'invalid_token');
  await prisma.$transaction([
    prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: await hashPassword(b.password), failedLogins: 0, lockedUntil: null } }),
    prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
  ]);
  await revokeAllSessions(rec.userId);
  return ok({ reset: true });
});
